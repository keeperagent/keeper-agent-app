import { getReleaseTimes, getSpread, Point } from "./smoke";

// Turns the logo image into dots: samples its pixels on a grid

export enum DotPart {
  Body = 0,
  Wing = 1,
  Tail = 2,
  Sparkle = 3,
}

// the wing is drawn first so the body covers its joint
const PART_ORDER: DotPart[] = [
  DotPart.Wing,
  DotPart.Tail,
  DotPart.Body,
  DotPart.Sparkle,
];

// outlines and pivots in the logo's own pixels (1024 x 1024)
const LOGO_PIXELS = 1024;
const WING_OUTLINE: Point[] = [
  [20, 290],
  [285, 300],
  [330, 380],
  [345, 470],
  [395, 540],
  [380, 640],
  [250, 665],
  [40, 560],
];
const WING_PIVOT: Point = [395, 555];
const TAIL_OUTLINE: Point[] = [
  [230, 690],
  [370, 690],
  [425, 750],
  [330, 900],
  [225, 880],
];
const TAIL_PIVOT: Point = [400, 715];
const SPARKLE_BOX = { left: 805, top: 165, right: 945, bottom: 270 };

const MIN_ALPHA = 40;

export type DotSet = {
  x: Float32Array;
  y: Float32Array;
  // the opening: when the dot leaves the smoke's source, and where around
  // the source it starts (-1..1)
  release: Float32Array;
  spread: Float32Array;
  pushX: Float32Array;
  pushY: Float32Array;
  colors: string[];
  parts: Uint8Array;
  wingPivot: Point;
  tailPivot: Point;
};

type BuildOptions = {
  size: number;
  spacing: number;
};

type RawDot = {
  x: number;
  y: number;
  color: string;
  part: DotPart;
};

const isInside = (point: Point, outline: Point[]): boolean => {
  let isIn = false;
  for (
    let current = 0, previous = outline.length - 1;
    current < outline.length;
    previous = current, current += 1
  ) {
    const [currentX, currentY] = outline[current];
    const [previousX, previousY] = outline[previous];
    const crosses =
      currentY > point[1] !== previousY > point[1] &&
      point[0] <
        ((previousX - currentX) * (point[1] - currentY)) /
          (previousY - currentY) +
          currentX;
    if (crosses) {
      isIn = !isIn;
    }
  }

  return isIn;
};

const getPart = (logoX: number, logoY: number): DotPart => {
  const point: Point = [logoX, logoY];
  if (isInside(point, WING_OUTLINE)) {
    return DotPart.Wing;
  }
  if (isInside(point, TAIL_OUTLINE)) {
    return DotPart.Tail;
  }

  const isInSparkle =
    logoX >= SPARKLE_BOX.left &&
    logoX <= SPARKLE_BOX.right &&
    logoY >= SPARKLE_BOX.top &&
    logoY <= SPARKLE_BOX.bottom;
  if (isInSparkle) {
    return DotPart.Sparkle;
  }

  return DotPart.Body;
};

export const buildDots = (
  image: HTMLImageElement,
  options: BuildOptions,
): DotSet => {
  const { size, spacing } = options;
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = image.naturalWidth;
  sampleCanvas.height = image.naturalHeight;
  const sampleContext = sampleCanvas.getContext("2d", {
    willReadFrequently: true,
  });
  if (!sampleContext) {
    throw new Error("no 2d context");
  }
  sampleContext.drawImage(image, 0, 0);
  const { data, width, height } = sampleContext.getImageData(
    0,
    0,
    sampleCanvas.width,
    sampleCanvas.height,
  );

  // image pixels -> CSS px of the logo's box
  const toDisplay = size / width;
  const toLogo = LOGO_PIXELS / width;
  const step = Math.max(1, spacing / toDisplay);
  const rawDots: RawDot[] = [];
  for (let imageY = step / 2; imageY < height; imageY += step) {
    for (let imageX = step / 2; imageX < width; imageX += step) {
      const offset = (Math.floor(imageY) * width + Math.floor(imageX)) * 4;
      const alpha = data[offset + 3];
      if (alpha < MIN_ALPHA) {
        continue;
      }
      const red = data[offset];
      const green = data[offset + 1];
      const blue = data[offset + 2];
      rawDots.push({
        x: imageX * toDisplay,
        y: imageY * toDisplay,
        color: `rgba(${red}, ${green}, ${blue}, ${(alpha / 255).toFixed(3)})`,
        part: getPart(imageX * toLogo, imageY * toLogo),
      });
    }
  }
  rawDots.sort(
    (first, second) =>
      PART_ORDER.indexOf(first.part) - PART_ORDER.indexOf(second.part),
  );

  const count = rawDots.length;
  const dots: DotSet = {
    x: new Float32Array(count),
    y: new Float32Array(count),
    release: new Float32Array(count),
    spread: new Float32Array(count),
    pushX: new Float32Array(count),
    pushY: new Float32Array(count),
    colors: new Array(count),
    parts: new Uint8Array(count),
    wingPivot: [
      (WING_PIVOT[0] / LOGO_PIXELS) * size,
      (WING_PIVOT[1] / LOGO_PIXELS) * size,
    ],
    tailPivot: [
      (TAIL_PIVOT[0] / LOGO_PIXELS) * size,
      (TAIL_PIVOT[1] / LOGO_PIXELS) * size,
    ],
  };
  rawDots.forEach((rawDot, index) => {
    dots.x[index] = rawDot.x;
    dots.y[index] = rawDot.y;
    dots.spread[index] = getSpread();
    dots.colors[index] = rawDot.color;
    dots.parts[index] = rawDot.part;
  });
  dots.release = getReleaseTimes(dots.x, dots.y, size);

  return dots;
};
