const TREND =
  "M0 78C8 70 12 48 20 52S32 80 40 66S52 24 60 34S74 70 82 50S94 30 100 38";

// a bar with this mask shows only the drawn shape, stretched to the bar's size
const getMask = (shape: string): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">${shape}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};

export const TREND_MASK = getMask(
  `<path d="${TREND}V100H0Z" opacity="0.4"/><path d="${TREND}" fill="none" stroke="#000" stroke-width="2" vector-effect="non-scaling-stroke"/>`,
);

export const TILE_MASK = getMask(
  '<rect x="7" y="7" width="86" height="86" rx="14"/>',
);
