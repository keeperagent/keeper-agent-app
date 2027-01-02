export interface ITheme {
  colorBgPrimary: string;
  colorBgSecondary: string;
  colorBgTransparent: string;
  colorBgTransparentLight: string;
  colorBgNested: string;
  colorBgTag: string;
  colorBorder: string;
  colorBorderInput: string;
  menuLabelActiveColor: string;
  menuBgActive: string;
  scrollBarThumbColor: string;
  scrollBarTrackColor: string;
  colorBgWorkflow: string;
  colorAlignmentLine: string;
  colorBgNode: string;
  boxShadowNode: string;
  boxShadowNodeBold: string;
  colorBorderSecondary: string;
  colorBorderSubtle: string;
  colorSwatchBorder: string; // edge of the color squares in the tables
  colorBgStatistic: string;

  colorTextPrimary: string;
  colorTextSecondary: string;
  colorPrimary: string;
  colorPrimaryLight: string;
  ghostBtnColor: string;
  colorBgInput: string;
  clearBtnColorHover: string;
  colorBgInputDisable: string;
  colorBgUserMessage: string;
  colorBgCard: string;
  colorBorderHover: string;
  colorBgSurface: string;

  colorBgHistoryBody: string;
  colorBorderOutlineBtn: string;
  colorTextOutlineBtn: string;
}

const lightTheme: ITheme = {
  colorBgPrimary: "rgb(255, 255, 255)",
  colorBgSecondary: "rgb(255, 255, 255)",
  colorBgTransparent: "rgba(0, 0, 0, 0.05)",
  colorBgTransparentLight: "rgba(0, 0, 0, 0.02)",
  colorBgNested: "rgba(99, 102, 241, 0.05)",
  colorBgTag: "#f2f2f2",
  colorBorder: "#e0e0e0",
  colorBorderInput: "#c0c2c4",
  menuLabelActiveColor: "rgb(79, 70, 229)",
  menuBgActive: "rgba(133, 122, 233, 0.15)",
  colorTextPrimary: "rgb(56, 60, 64)",
  colorTextSecondary: "rgb(110, 107, 123)",
  scrollBarThumbColor: "rgba(0, 0, 0, 0.5)",
  scrollBarTrackColor: "rgba(0, 0, 0, 0.1)",
  colorBgWorkflow: "rgba(0, 0, 0, 0.03)",
  colorAlignmentLine: "rgba(2, 132, 199, 0.8)",
  colorBgNode: "white",
  boxShadowNode: "0px 0px 20px rgba(0, 0, 0, 0.05)",
  boxShadowNodeBold: "0px 0px 20px rgba(0, 0, 0, 0.2)",
  colorBorderSecondary: "transparent",
  colorBorderSubtle: "rgba(0, 0, 0, 0.07)",
  colorSwatchBorder: "rgba(0, 0, 0, 0.06)",
  colorBgStatistic: "rgb(255, 255, 255)",

  colorPrimary: "rgb(79, 70, 229)",
  colorPrimaryLight: "rgb(133, 122, 233)",
  ghostBtnColor: "rgb(79, 70, 229)",
  colorBgInput: "#f2f2f2",
  clearBtnColorHover: "#ece0ed",
  colorBgInputDisable: "#f2f2f2",
  colorBgUserMessage: "rgb(242, 242, 242)",
  colorBgCard: "rgb(255, 255, 255)",
  colorBorderHover: "#c0c2c4",
  colorBgSurface: "#f8f9fa",
  colorBgHistoryBody: "#ffffff",
  colorBorderOutlineBtn: "rgba(15, 15, 25, 0.1)",
  colorTextOutlineBtn: "#18181b",
};

const darkTheme: ITheme = {
  colorBgPrimary: "rgb(20, 20, 20)",
  colorBgSecondary: "rgb(20, 20, 20)",
  colorBgTransparent: "rgba(0, 0, 0, 0.7)",
  colorBgTransparentLight: "rgba(0, 0, 0, 0.3)",
  colorBgNested: "rgba(255, 255, 255, 0.035)",
  colorBgTag: "rgba(15, 15, 15, 0.7)",
  colorBorder: "rgba(80, 80, 80, 0.5)",
  colorBorderInput: "rgba(80, 80, 80, 0.7)",
  menuLabelActiveColor: "rgb(255, 255, 255)",
  menuBgActive: "rgba(79, 70, 229, 0.7)",
  colorTextPrimary: "rgb(255, 255, 255)",
  colorTextSecondary: "rgb(150, 150, 150)",
  scrollBarThumbColor: "rgba(80, 80, 80, 1)",
  scrollBarTrackColor: "rgba(80, 80, 80, 0.5)",
  colorBgWorkflow: "rgba(50, 50, 50, 0.6)",
  colorAlignmentLine: "rgba(56, 189, 248, 0.6)",
  colorBgNode: "rgb(20, 20, 20)",
  boxShadowNode: "transparent",
  boxShadowNodeBold: "0px 0px 20px rgba(255, 255, 255, 0.2)",
  colorBorderSecondary: "rgba(80, 80, 80, 0.7)",
  colorBorderSubtle: "rgba(255, 255, 255, 0.07)",
  colorSwatchBorder: "rgba(255, 255, 255, 0.2)",
  colorBgStatistic: "rgb(28, 28, 28, 1)",

  colorPrimary: "rgb(79, 70, 229)",
  colorPrimaryLight: "rgb(133, 122, 233)",
  ghostBtnColor: "rgb(133, 122, 233)",
  colorBgInput: "rgb(92 84 98)",
  clearBtnColorHover: "rgb(62 55 68)",
  colorBgInputDisable: "rgba(0, 0, 0, 0.2)",
  colorBgUserMessage: "rgb(45, 45, 45)",
  colorBgCard: "rgb(45, 45, 45)",
  colorBorderHover: "rgba(140, 140, 140, 0.8)",
  colorBgSurface: "rgb(45, 45, 45)",
  colorBgHistoryBody: "rgba(255, 255, 255, 0.04)",
  colorBorderOutlineBtn: "rgba(255, 255, 255, 0.08)",
  colorTextOutlineBtn: "#c9c9d1",
};

export { lightTheme, darkTheme };
