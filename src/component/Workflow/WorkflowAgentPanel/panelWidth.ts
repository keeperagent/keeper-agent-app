const PANEL_WIDTH_KEY = "workflowAgentPanelWidth";
export const DEFAULT_PANEL_WIDTH = 500;
export const MIN_PANEL_WIDTH = 360;
export const MAX_PANEL_WIDTH = 900;
export const MIN_CANVAS_WIDTH = 400;

export const clampPanelWidth = (width: number): number =>
  Math.min(MAX_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, Math.round(width)));

export const readSavedPanelWidth = (): number => {
  const savedWidth = Number(window.localStorage.getItem(PANEL_WIDTH_KEY));
  if (!Number.isFinite(savedWidth) || savedWidth <= 0) {
    return DEFAULT_PANEL_WIDTH;
  }
  return clampPanelWidth(savedWidth);
};

export const savePanelWidth = (width: number): void => {
  window.localStorage.setItem(PANEL_WIDTH_KEY, String(clampPanelWidth(width)));
};
