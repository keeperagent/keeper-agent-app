import { IGraphNode, IGraphNodeType } from "@/electron/type";
import { CATEGORY_LIST } from "../constant";
import { IClusterAssignment } from "./layout";

export const hexToRgba = (
  hex: string,
  alpha = 1,
): [number, number, number, number] => {
  const normalizedHex = hex.replace("#", "");
  const red = parseInt(normalizedHex.substring(0, 2), 16) / 255;
  const green = parseInt(normalizedHex.substring(2, 4), 16) / 255;
  const blue = parseInt(normalizedHex.substring(4, 6), 16) / 255;

  return [red, green, blue, alpha];
};

export const hexToHsl = (hex: string): [number, number, number] => {
  const normalizedHex = hex.replace("#", "");
  const red = parseInt(normalizedHex.substring(0, 2), 16) / 255;
  const green = parseInt(normalizedHex.substring(2, 4), 16) / 255;
  const blue = parseInt(normalizedHex.substring(4, 6), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  let hue = 0;
  let saturation = 0;

  if (max !== min) {
    const delta = max - min;
    saturation =
      lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === red) {
      hue = ((green - blue) / delta + (green < blue ? 6 : 0)) * 60;
    } else if (max === green) {
      hue = ((blue - red) / delta + 2) * 60;
    } else {
      hue = ((red - green) / delta + 4) * 60;
    }
  }

  return [hue, saturation, lightness];
};

export const hslToHex = (
  hue: number,
  saturation: number,
  lightness: number,
): string => {
  const normalizedHue = ((hue % 360) + 360) % 360;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const xValue = chroma * (1 - Math.abs(((normalizedHue / 60) % 2) - 1));
  const matchValue = lightness - chroma / 2;
  let red = 0;
  let green = 0;
  let blue = 0;

  if (normalizedHue < 60) {
    [red, green, blue] = [chroma, xValue, 0];
  } else if (normalizedHue < 120) {
    [red, green, blue] = [xValue, chroma, 0];
  } else if (normalizedHue < 180) {
    [red, green, blue] = [0, chroma, xValue];
  } else if (normalizedHue < 240) {
    [red, green, blue] = [0, xValue, chroma];
  } else if (normalizedHue < 300) {
    [red, green, blue] = [xValue, 0, chroma];
  } else {
    [red, green, blue] = [chroma, 0, xValue];
  }

  const toHex = (value: number) =>
    Math.round((value + matchValue) * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(red)}${toHex(green)}${toHex(blue)}`;
};

export const SUB_CLUSTER_HUE_STEP = 137.508;

const CLUSTER_EDGE_FADE_DARK = {
  minSaturationScale: 0.55,
  lightnessLift: 0.22,
};
const CLUSTER_EDGE_FADE_LIGHT = {
  minSaturationScale: 0.85,
  lightnessLift: 0.08,
};

export const fadeTowardClusterEdge = (
  hex: string,
  distanceRatio: number,
  isLightMode: boolean,
): string => {
  const clamped = Math.min(1, Math.max(0, distanceRatio));
  if (clamped === 0) {
    return hex;
  }

  let fade = CLUSTER_EDGE_FADE_DARK;
  if (isLightMode) {
    fade = CLUSTER_EDGE_FADE_LIGHT;
  }
  const [hue, saturation, lightness] = hexToHsl(hex);
  const fadedSaturation =
    saturation * (1 - clamped * (1 - fade.minSaturationScale));
  const fadedLightness = Math.min(
    0.92,
    lightness + clamped * fade.lightnessLift,
  );

  return hslToHex(hue, fadedSaturation, fadedLightness);
};

const LIGHT_MODE_MAX_LIGHTNESS = 0.45;
const LIGHT_MODE_MIN_SATURATION = 0.6;

const subClusterHex = (
  hue: number,
  saturation: number,
  lightness: number,
  isLightMode: boolean,
): string => {
  if (!isLightMode) {
    return hslToHex(hue, saturation, lightness);
  }
  return hslToHex(
    hue,
    Math.max(saturation, LIGHT_MODE_MIN_SATURATION),
    Math.min(lightness, LIGHT_MODE_MAX_LIGHTNESS),
  );
};

export const categoryColor = (
  type: IGraphNodeType,
  isLightMode: boolean,
): string => {
  const category = CATEGORY_LIST.find((item) => item.type === type);
  if (!category) {
    return isLightMode ? "#888888" : "#aaaaaa";
  }
  return isLightMode ? category.colorLight : category.colorDark;
};

const MULTI_HUE_CATEGORY_TYPES = new Set<IGraphNodeType>([
  "WALLET",
  "WALLET_GROUP",
  "AGENT",
  "AGENT_TASK",
]);

export const legendSwatchBackground = (
  type: IGraphNodeType,
  isLightMode: boolean,
): string => {
  const base = categoryColor(type, isLightMode);
  if (!MULTI_HUE_CATEGORY_TYPES.has(type)) {
    return base;
  }
  const [hue, saturation, lightness] = hexToHsl(base);
  const stops = [0, 1, 2].map((subIndex) =>
    subClusterHex(
      hue + subIndex * SUB_CLUSTER_HUE_STEP,
      saturation,
      lightness,
      isLightMode,
    ),
  );
  return `linear-gradient(135deg, ${stops.join(", ")})`;
};

export const clusterColor = (
  clusterIndex: number,
  clusterAssignment: IClusterAssignment,
  isLightMode: boolean,
): string => {
  const subClusterMeta = clusterAssignment.subClusterMetaByIndex[clusterIndex];
  if (!subClusterMeta) {
    return isLightMode ? "#888888" : "#aaaaaa";
  }
  const [baseHue, saturation, lightness] = hexToHsl(
    categoryColor(subClusterMeta.type, isLightMode),
  );
  const hue = baseHue + subClusterMeta.subIndex * SUB_CLUSTER_HUE_STEP;
  return subClusterHex(hue, saturation, lightness, isLightMode);
};

export const nodeDisplayColor = (
  node: IGraphNode,
  clusterAssignment: IClusterAssignment | null,
  isLightMode: boolean,
): string => {
  const clusterIndex = clusterAssignment?.indexByNodeId[node.id];
  if (clusterAssignment && clusterIndex !== undefined) {
    return clusterColor(clusterIndex, clusterAssignment, isLightMode);
  }
  return categoryColor(node.type, isLightMode);
};
