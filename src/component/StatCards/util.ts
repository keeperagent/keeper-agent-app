// a small part shows "<1%", not "0%"
export const formatPercent = (ratio: number): string => {
  const percent = Math.round(ratio * 100);
  return percent === 0 ? "<1%" : `${percent}%`;
};
