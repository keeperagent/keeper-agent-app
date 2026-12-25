import { ReactNode } from "react";
import { ConfigProvider, Splitter } from "antd";
import type { SplitterProps } from "antd";
import { useTheme } from "styled-components";
import { ITheme } from "@/style/theme";

const GAP_THEME = {
  splitBarDraggableSize: 30,
  splitBarSize: 4,
  controlItemBgActive: "rgba(128, 128, 128, 0.35)",
  controlItemBgActiveHover: "rgba(128, 128, 128, 0.55)",
};

const getBorderLineTheme = (colorBorder?: string) => ({
  ...GAP_THEME,
  splitBarSize: 1,
  controlItemBgHover: colorBorder,
});

type PanelSplitterProps = SplitterProps & {
  hasBorderLine?: boolean;
  children?: ReactNode;
};

const PanelSplitter = ({
  hasBorderLine = false,
  children,
  ...splitterProps
}: PanelSplitterProps) => {
  const theme = useTheme() as ITheme;
  const splitterTheme = hasBorderLine
    ? getBorderLineTheme(theme?.colorBorder)
    : GAP_THEME;

  return (
    <ConfigProvider theme={{ components: { Splitter: splitterTheme } }}>
      <Splitter {...splitterProps}>{children}</Splitter>
    </ConfigProvider>
  );
};

PanelSplitter.Panel = Splitter.Panel;

export default PanelSplitter;
