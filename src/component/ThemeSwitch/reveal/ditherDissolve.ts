import { darkTheme, lightTheme } from "@/style/theme";
import {
  IPoint,
  IRevealContext,
  TWO_PI,
  clamp,
  createRandom,
  createSeed,
  easeInOutQuad,
  easeOutCubic,
  getFarthestCornerDistance,
} from "./shared";
import { IRevealOverlay, runOverlayReveal } from "./engine";
import { INoise2D, createFbm, createValueNoise } from "./noise";
import { getBlueNoise, sampleBlueNoise, warmUpBlueNoise } from "./blueNoise";

/**
 * A noisy edge spreads from the toggle. Around it, a band of dither grain dissolves
 * one theme into the other:
 * - outside the edge: dots of the incoming theme eat into the old UI
 *   (orange → periwinkle accents right at the front, dark mode only)
 * - inside the edge: leftover dots of the outgoing theme cling on, then dissolve
 */

const DITHER_CONFIG = {
  timing: {
    durationMs: 2500,
    // clip-path keyframes; more = smoother edge motion, bigger keyframe payload
    keyframeCount: 60,
    // overlay fades out over the last 10% of the reveal
    fadeStart: 0.9,
  },
  edge: {
    pointCount: 360,
    // the spread starts this wide (px), so it is seen right away
    startRadius: 70,
    // final radius as a multiple of the farthest-corner distance
    reach: 1.35,
    noiseAmount: 0.3,
    // larger = more, smaller wobbles around the edge
    noiseScale: 5,
    // how fast the wobbles shift as the edge grows
    noiseSpeed: 1.4,
    noiseDriftX: 0.4,
    noiseDriftY: 0.3,
    noiseOctaves: 4,
  },
  bands: {
    // grain band outside the edge grows from min to max mid-spread, then shrinks
    outsideMin: 40,
    outsideMax: 150,
    // how far leftover old-theme grain reaches inside the edge
    inside: 70,
    // higher = grain thins out faster away from the edge
    outsideFalloff: 1.6,
    insideFalloff: 2,
    insideMaxDensity: 0.85,
  },
  grain: {
    // blue noise share of the threshold; the rest is per-cell hash noise
    blueNoiseWeight: 0.85,
  },
  ramp: {
    // grid resolution; every block size below must be a multiple of it
    cellSize: 2,
    // the ramp picks one block size per tile; block sizes must divide it
    tileSize: 8,
    fineBlock: 2,
    mediumBlock: 4,
    coarseBlock: 8,
    // outside the edge: fine → medium → coarse at these distances
    fineZoneOutside: 28,
    mediumZoneOutside: 75,
    // inside the edge: fine → medium at this distance
    fineZoneInside: 24,
  },
  twinkle: {
    zoneOutside: 30,
    zoneInside: 20,
    // how often thresholds near the edge re-roll
    intervalMs: 60,
    // 0 = static grain, 1 = pure static noise
    strength: 0.35,
  },
  accent: {
    // orange from the edge up to emberBand, periwinkle up to trailBand
    emberBand: 10,
    trailBand: 24,
    // share of incoming dots in the accent bands that get colored
    chance: 0.3,
    // ± px randomness on band boundaries so they don't read as hard rings
    jitter: 1.5,
  },
  sparks: {
    count: 90,
    // when sparks are born, as reveal progress
    birthStart: 0.04,
    birthSpread: 0.8,
    // how long each spark lives, as reveal progress
    lifeMin: 0.2,
    lifeSpread: 0.5,
    // how far a spark flies, in px
    travelMin: 50,
    travelSpread: 170,
    // sideways curve, in radians over its life
    drift: 0.12,
    // launch point = edge + this share of the outside band
    launchOffset: 0.3,
    // aging sparks skip frames until gone; higher = they flicker out sooner
    fadeSkip: 0.85,
    emberChance: 0.6,
  },
  colors: {
    ember: "rgb(245, 158, 11)",
    trail: "rgb(110, 120, 255)",
  },
};

const SALT_ACCENT = 0x9e3779b9;
const SALT_JITTER = 0x85ebca6b;
const SALT_GRAIN = 0xc2b2ae35;
const SALT_SPARKS = 0x51ed270b;
const SALT_FRAME = 0x27d4eb2d;

type IDitherGeometry = {
  originX: number;
  originY: number;
  farthestDistance: number;
  fbm: INoise2D;
  seed: number;
};

type IDitherGrid = {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  imageData: ImageData;
  pixels: Uint32Array;
  columns: number;
  rows: number;
};

// colors packed for direct ImageData writes
type IDitherPalette = {
  incoming: number;
  outgoing: number;
  ember: number;
  trail: number;
  // sparks fly ahead of the edge
  sparkEmber: number;
  sparkTrail: number;
};

type ISpark = {
  angle: number;
  birth: number;
  life: number;
  travel: number;
  drift: number;
  size: number;
  isEmber: boolean;
  // set on the first frame the spark is alive
  launchRadius: number | null;
};

type IFrameState = {
  radii: Float32Array;
  bandOutside: number;
  frameSalt: number;
  blueNoise: Float32Array;
};

const BYTE = 256;
const OPAQUE_ALPHA = 255;

// turn "rgb(r, g, b)" into one number holding a whole pixel, so the grid can
// write a pixel in a single step through its Uint32Array view of the ImageData.
// ImageData stores each pixel as 4 bytes [red, green, blue, alpha]
const packColor = (color: string) => {
  const channels = (color.match(/\d+/g) || ["0", "0", "0"]).map(Number);
  const [red, green, blue] = channels;
  return (
    red + green * BYTE + blue * BYTE * BYTE + OPAQUE_ALPHA * BYTE * BYTE * BYTE
  );
};

const HASH_PRIME_COLUMN = 374761393;
const HASH_PRIME_ROW = 668265263;
const HASH_PRIME_MIX = 1274126177;
const UINT32_RANGE = 4294967296;

// stable "random" number in [0, 1) for a cell
const hashCell = (column: number, row: number, seed: number) => {
  let hash =
    (Math.imul(column, HASH_PRIME_COLUMN) + Math.imul(row, HASH_PRIME_ROW)) ^
    seed;
  hash = Math.imul(hash ^ (hash >>> 13), HASH_PRIME_MIX);
  return ((hash ^ (hash >>> 16)) >>> 0) / UINT32_RANGE;
};

const getFadeOutAlpha = (progress: number) => {
  const { fadeStart } = DITHER_CONFIG.timing;
  return 1 - clamp((progress - fadeStart) / (1 - fadeStart), 0, 1);
};

const buildPalette = (nextIsLightMode: boolean): IDitherPalette => {
  const { colors } = DITHER_CONFIG;
  const sparkEmber = packColor(colors.ember);
  const sparkTrail = packColor(colors.trail);
  if (nextIsLightMode) {
    const white = packColor(lightTheme.colorBgPrimary);
    // monochrome: pure light breaking through, colored grain reads as dirt on white
    return {
      incoming: white,
      outgoing: packColor(darkTheme.colorBgPrimary),
      ember: white,
      trail: white,
      sparkEmber,
      sparkTrail,
    };
  }

  return {
    incoming: packColor(darkTheme.colorBgPrimary),
    outgoing: packColor(lightTheme.colorBgPrimary),
    ember: packColor(colors.ember),
    trail: packColor(colors.trail),
    sparkEmber,
    sparkTrail,
  };
};

const createDitherGeometry = (
  originX: number,
  originY: number,
  seed: number,
): IDitherGeometry => {
  const random = createRandom(seed);
  return {
    originX,
    originY,
    farthestDistance: getFarthestCornerDistance(
      originX,
      originY,
      window.innerWidth,
      window.innerHeight,
    ),
    fbm: createFbm(createValueNoise(random), DITHER_CONFIG.edge.noiseOctaves),
    seed,
  };
};

// edge radius for each of `pointCount` evenly spaced angles
const buildEdgeRadii = (geometry: IDitherGeometry, progress: number) => {
  const {
    pointCount,
    startRadius,
    reach,
    noiseAmount,
    noiseScale,
    noiseSpeed,
  } = DITHER_CONFIG.edge;
  const { noiseDriftX, noiseDriftY } = DITHER_CONFIG.edge;
  const { farthestDistance, fbm } = geometry;
  const endRadius = farthestDistance * reach;
  const baseRadius =
    startRadius + (endRadius - startRadius) * easeInOutQuad(progress);
  const time = progress * noiseSpeed;
  const radii = new Float32Array(pointCount);

  for (let pointIndex = 0; pointIndex < pointCount; pointIndex++) {
    const angle = (pointIndex / pointCount) * TWO_PI;
    const edgeNoise = fbm(
      Math.cos(angle) * noiseScale + time * noiseDriftX,
      Math.sin(angle) * noiseScale - time * noiseDriftY,
    );
    radii[pointIndex] = Math.max(0, baseRadius * (1 + edgeNoise * noiseAmount));
  }

  return radii;
};

const buildEdgePoints = (
  geometry: IDitherGeometry,
  progress: number,
): IPoint[] => {
  const { pointCount } = DITHER_CONFIG.edge;
  const radii = buildEdgeRadii(geometry, progress);
  const points: IPoint[] = [];
  radii.forEach((radius, pointIndex) => {
    const angle = (pointIndex / pointCount) * TWO_PI;
    points.push({
      x: geometry.originX + Math.cos(angle) * radius,
      y: geometry.originY + Math.sin(angle) * radius,
    });
  });
  return points;
};

const getRadiiRange = (radii: Float32Array) => {
  let minimum = Infinity;
  let maximum = 0;
  radii.forEach((radius) => {
    minimum = Math.min(minimum, radius);
    maximum = Math.max(maximum, radius);
  });
  return { minimum, maximum };
};

// nearest edge sample for any angle (any range, wraps around)
const getEdgeIndex = (angle: number) => {
  const { pointCount } = DITHER_CONFIG.edge;
  let normalizedAngle = angle % TWO_PI;
  if (normalizedAngle < 0) {
    normalizedAngle += TWO_PI;
  }
  return Math.round((normalizedAngle / TWO_PI) * pointCount) % pointCount;
};

// offset is relative to the origin
const getSignedDistance = (
  radii: Float32Array,
  offsetX: number,
  offsetY: number,
) => {
  const edgeIndex = getEdgeIndex(Math.atan2(offsetY, offsetX));
  return Math.hypot(offsetX, offsetY) - radii[edgeIndex];
};

// the grain band is widest mid-spread
const getBandOutside = (progress: number) => {
  const { outsideMin, outsideMax } = DITHER_CONFIG.bands;
  return outsideMin + (outsideMax - outsideMin) * Math.sin(Math.PI * progress);
};

// done once even the leftover old-theme grain behind the edge is past every corner
const isDitherComplete = (geometry: IDitherGeometry, progress: number) => {
  const { minimum } = getRadiiRange(buildEdgeRadii(geometry, progress));
  return minimum - DITHER_CONFIG.bands.inside > geometry.farthestDistance;
};

const createDitherGrid = (): IDitherGrid | null => {
  const { cellSize } = DITHER_CONFIG.ramp;
  const columns = Math.ceil(window.innerWidth / cellSize);
  const rows = Math.ceil(window.innerHeight / cellSize);
  const canvas = document.createElement("canvas");
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }
  const imageData = context.createImageData(columns, rows);

  return {
    canvas,
    context,
    imageData,
    pixels: new Uint32Array(imageData.data.buffer),
    columns,
    rows,
  };
};

// resolution ramp: fine grain at the edge, chunky blocks further out
const pickBlockSize = (signedDistance: number) => {
  const { ramp } = DITHER_CONFIG;
  if (signedDistance >= 0) {
    if (signedDistance < ramp.fineZoneOutside) {
      return ramp.fineBlock;
    }
    if (signedDistance < ramp.mediumZoneOutside) {
      return ramp.mediumBlock;
    }
    return ramp.coarseBlock;
  }
  if (-signedDistance < ramp.fineZoneInside) {
    return ramp.fineBlock;
  }

  return ramp.mediumBlock;
};

const fillBlock = (
  grid: IDitherGrid,
  pixelX: number,
  pixelY: number,
  blockSize: number,
  color: number,
) => {
  const { cellSize } = DITHER_CONFIG.ramp;
  const { pixels, columns, rows } = grid;
  const startColumn = Math.floor(pixelX / cellSize);
  const startRow = Math.floor(pixelY / cellSize);
  const cellSpan = Math.max(1, blockSize / cellSize);
  const endColumn = Math.min(columns, startColumn + cellSpan);
  const endRow = Math.min(rows, startRow + cellSpan);
  for (let row = Math.max(0, startRow); row < endRow; row++) {
    const rowOffset = row * columns;
    for (let column = Math.max(0, startColumn); column < endColumn; column++) {
      pixels[rowOffset + column] = color;
    }
  }
};

const getThreshold = (
  frameState: IFrameState,
  signedDistance: number,
  blockColumn: number,
  blockRow: number,
  blockSize: number,
  seed: number,
) => {
  const { blueNoiseWeight } = DITHER_CONFIG.grain;
  const { twinkle } = DITHER_CONFIG;
  const levelSalt = seed ^ Math.imul(blockSize, SALT_GRAIN);
  const threshold =
    sampleBlueNoise(frameState.blueNoise, blockColumn, blockRow) *
      blueNoiseWeight +
    hashCell(blockColumn, blockRow, levelSalt) * (1 - blueNoiseWeight);

  const isInTwinkleZone =
    signedDistance > -twinkle.zoneInside &&
    signedDistance < twinkle.zoneOutside;
  if (!isInTwinkleZone) {
    return threshold;
  }
  const reroll = hashCell(
    blockColumn,
    blockRow,
    levelSalt ^ frameState.frameSalt,
  );

  return threshold * (1 - twinkle.strength) + reroll * twinkle.strength;
};

// orange right at the front, periwinkle behind it, plain theme color beyond
const pickIncomingColor = (
  palette: IDitherPalette,
  signedDistance: number,
  pixelX: number,
  pixelY: number,
  seed: number,
) => {
  const { accent } = DITHER_CONFIG;
  const isAccent = hashCell(pixelY, pixelX, seed ^ SALT_ACCENT) < accent.chance;
  if (!isAccent) {
    return palette.incoming;
  }

  const jitter = (hashCell(pixelX, pixelY, seed ^ SALT_JITTER) - 0.5) * 2;
  const jitteredDistance = signedDistance + jitter * accent.jitter;
  if (jitteredDistance < accent.emberBand) {
    return palette.ember;
  }
  if (jitteredDistance < accent.trailBand) {
    return palette.trail;
  }

  return palette.incoming;
};

// returns the packed color for a block, or 0 for "leave transparent"
const resolveBlockColor = (
  frameState: IFrameState,
  palette: IDitherPalette,
  signedDistance: number,
  pixelX: number,
  pixelY: number,
  blockSize: number,
  seed: number,
) => {
  const { bands } = DITHER_CONFIG;
  const { bandOutside } = frameState;
  const isOutside = signedDistance > 0 && signedDistance < bandOutside;
  const isInside = signedDistance <= 0 && -signedDistance < bands.inside;
  if (!isOutside && !isInside) {
    return 0;
  }

  const threshold = getThreshold(
    frameState,
    signedDistance,
    Math.floor(pixelX / blockSize),
    Math.floor(pixelY / blockSize),
    blockSize,
    seed,
  );

  if (isOutside) {
    const density = Math.pow(
      1 - signedDistance / bandOutside,
      bands.outsideFalloff,
    );
    if (density <= threshold) {
      return 0;
    }
    return pickIncomingColor(palette, signedDistance, pixelX, pixelY, seed);
  }

  const density =
    Math.pow(1 + signedDistance / bands.inside, bands.insideFalloff) *
    bands.insideMaxDensity;
  if (density <= threshold) {
    return 0;
  }
  return palette.outgoing;
};

// walks the screen in tiles
const renderGrainBand = (
  grid: IDitherGrid,
  geometry: IDitherGeometry,
  palette: IDitherPalette,
  frameState: IFrameState,
) => {
  const { tileSize } = DITHER_CONFIG.ramp;
  const { originX, originY, seed } = geometry;
  const { radii, bandOutside } = frameState;
  const radiiRange = getRadiiRange(radii);
  const nearestRelevant =
    radiiRange.minimum - DITHER_CONFIG.bands.inside - tileSize;
  const farthestRelevant = radiiRange.maximum + bandOutside + tileSize;
  const tileColumns = Math.ceil(window.innerWidth / tileSize);
  const tileRows = Math.ceil(window.innerHeight / tileSize);

  for (let tileRow = 0; tileRow < tileRows; tileRow++) {
    const tileY = tileRow * tileSize;
    for (let tileColumn = 0; tileColumn < tileColumns; tileColumn++) {
      const tileX = tileColumn * tileSize;
      const tileOffsetX = tileX + tileSize / 2 - originX;
      const tileOffsetY = tileY + tileSize / 2 - originY;
      const tileDistance = Math.hypot(tileOffsetX, tileOffsetY);
      if (tileDistance < nearestRelevant || tileDistance > farthestRelevant) {
        continue;
      }

      const tileSignedDistance = getSignedDistance(
        radii,
        tileOffsetX,
        tileOffsetY,
      );
      const blockSize = pickBlockSize(tileSignedDistance);

      for (let blockY = 0; blockY < tileSize; blockY += blockSize) {
        for (let blockX = 0; blockX < tileSize; blockX += blockSize) {
          const pixelX = tileX + blockX;
          const pixelY = tileY + blockY;
          let signedDistance = tileSignedDistance;
          if (blockSize < tileSize) {
            signedDistance = getSignedDistance(
              radii,
              pixelX + blockSize / 2 - originX,
              pixelY + blockSize / 2 - originY,
            );
          }
          const color = resolveBlockColor(
            frameState,
            palette,
            signedDistance,
            pixelX,
            pixelY,
            blockSize,
            seed,
          );
          if (color) {
            fillBlock(grid, pixelX, pixelY, blockSize, color);
          }
        }
      }
    }
  }
};

const createSparks = (seed: number): ISpark[] => {
  const { sparks: config } = DITHER_CONFIG;
  const random = createRandom(seed ^ SALT_SPARKS);
  const sparks: ISpark[] = [];
  for (let index = 0; index < config.count; index++) {
    sparks.push({
      angle: random() * TWO_PI,
      birth: config.birthStart + random() * config.birthSpread,
      life: config.lifeMin + random() * config.lifeSpread,
      travel: config.travelMin + random() * config.travelSpread,
      drift: (random() - 0.5) * config.drift,
      // 1 or 2 grid cells
      size: 1 + Math.floor(random() * 2),
      isEmber: random() < config.emberChance,
      launchRadius: null,
    });
  }
  return sparks;
};

const renderSparks = (
  grid: IDitherGrid,
  geometry: IDitherGeometry,
  palette: IDitherPalette,
  sparks: ISpark[],
  frameState: IFrameState,
  progress: number,
) => {
  const { launchOffset, fadeSkip } = DITHER_CONFIG.sparks;
  const { cellSize } = DITHER_CONFIG.ramp;
  const { originX, originY } = geometry;
  const { radii, bandOutside, frameSalt } = frameState;

  sparks.forEach((spark, sparkIndex) => {
    if (progress < spark.birth) {
      return;
    }
    const age = (progress - spark.birth) / spark.life;
    if (age >= 1) {
      return;
    }
    if (spark.launchRadius === null) {
      spark.launchRadius =
        radii[getEdgeIndex(spark.angle)] + bandOutside * launchOffset;
    }
    // dither-fade: an aging spark skips more and more frames until it is gone
    if (hashCell(sparkIndex, 0, frameSalt) < age * fadeSkip) {
      return;
    }

    const radius = spark.launchRadius + spark.travel * easeOutCubic(age);
    const angle = spark.angle + spark.drift * age;
    let color = palette.sparkTrail;
    if (spark.isEmber) {
      color = palette.sparkEmber;
    }
    fillBlock(
      grid,
      originX + Math.cos(angle) * radius,
      originY + Math.sin(angle) * radius,
      spark.size * cellSize,
      color,
    );
  });
};

const drawDitherFrame = (
  overlay: IRevealOverlay,
  grid: IDitherGrid,
  geometry: IDitherGeometry,
  palette: IDitherPalette,
  sparks: ISpark[],
  progress: number,
) => {
  const { canvas, context, pixelRatio } = overlay;
  const { durationMs } = DITHER_CONFIG.timing;
  const { cellSize } = DITHER_CONFIG.ramp;

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  if (progress <= 0) {
    return;
  }

  // twinkle re-rolls whenever this salt changes
  const twinkleStep = Math.floor(
    (progress * durationMs) / DITHER_CONFIG.twinkle.intervalMs,
  );
  const frameState: IFrameState = {
    radii: buildEdgeRadii(geometry, progress),
    bandOutside: getBandOutside(progress),
    frameSalt: Math.imul(twinkleStep + 1, SALT_FRAME),
    blueNoise: getBlueNoise(),
  };

  grid.pixels.fill(0);
  renderGrainBand(grid, geometry, palette, frameState);
  renderSparks(grid, geometry, palette, sparks, frameState, progress);
  grid.context.putImageData(grid.imageData, 0, 0);

  // nearest-neighbour upscale keeps every grid cell a crisp square
  context.imageSmoothingEnabled = false;
  context.globalAlpha = getFadeOutAlpha(progress);
  context.drawImage(
    grid.canvas,
    0,
    0,
    grid.columns * cellSize * pixelRatio,
    grid.rows * cellSize * pixelRatio,
  );
  context.globalAlpha = 1;
};

// call once on mount so the blue-noise texture is ready before the first toggle
const prepareDitherDissolve = () => {
  warmUpBlueNoise();
};

const runDitherDissolve = (revealContext: IRevealContext) => {
  const { originX, originY, nextIsLightMode, applyTheme } = revealContext;
  const grid = createDitherGrid();
  if (!grid) {
    applyTheme();
    return;
  }

  const seed = createSeed();
  const geometry = createDitherGeometry(originX, originY, seed);
  const sparks = createSparks(seed);
  const palette = buildPalette(nextIsLightMode);

  runOverlayReveal({
    revealContext,
    durationMs: DITHER_CONFIG.timing.durationMs,
    keyframeCount: DITHER_CONFIG.timing.keyframeCount,
    buildEdgePoints: (progress) => buildEdgePoints(geometry, progress),
    drawFrame: (overlay, progress) => {
      drawDitherFrame(overlay, grid, geometry, palette, sparks, progress);
    },
    isVisuallyComplete: (progress) => isDitherComplete(geometry, progress),
  });
};

export { runDitherDissolve, prepareDitherDissolve };
