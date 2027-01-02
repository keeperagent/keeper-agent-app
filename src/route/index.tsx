import { useMemo, ReactNode, useEffect, Suspense } from "react";
import { HashRouter, Routes, Route } from "react-router-dom";
import { connect } from "react-redux";
import { ThemeProvider } from "styled-components";
import { ThemeConfig, theme, ConfigProvider, App as AntApp } from "antd";
import { GlobalStyle } from "@/style/global";
import { lightTheme, darkTheme } from "@/style/theme";
import { OverideAntdStyle } from "@/style/overideAntd";
import { RootState } from "@/redux/store";
import { actSetIsFullscreen } from "@/redux/workflowRunner";
import { useTranslation } from "@/hook";
import RequireAuth from "./RequireAuth";
import { routesConfig } from "./config";
import LoadingFallback from "./LoadingFallback";
import NetworkListener from "./NetworkListener";
import LogListener from "./LogListener";
import SwipeNavigation from "./SwipeNavigation";

const light: ThemeConfig = {
  token: { colorPrimary: "#4f46e5" },
  algorithm: theme.defaultAlgorithm,
};

const darkTable = {
  headerBg: "#1a1a1a",
  borderColor: "#222222",
  colorSplit: "rgba(0, 0, 0, 0.5)",
  rowSelectedBg: "#1b1a2d",
  rowSelectedHoverBg: "#1f1d3a",
};

const dark: ThemeConfig = {
  token: { colorPrimary: "#4f46e5" },
  components: { Table: darkTable },
  algorithm: theme.darkAlgorithm,
};

export interface IRoute {
  isPrivateRoute: boolean;
  path: string;
  element: ReactNode;
  isFullScreen?: boolean | undefined;
}

const AppRoute = (props: any) => {
  const { isLightMode } = props;
  const { locale } = useTranslation();

  useEffect(() => {
    props?.actSetIsFullscreen(false);
  }, []);

  const theme = useMemo(() => {
    return isLightMode ? light : dark;
  }, [isLightMode]);

  return (
    <ConfigProvider theme={theme}>
      <AntApp>
        <ThemeProvider theme={isLightMode ? lightTheme : darkTheme}>
          <OverideAntdStyle />
          <GlobalStyle locale={locale} />
          <NetworkListener />
          <LogListener />

          <HashRouter>
            <SwipeNavigation />
            <Suspense fallback={<LoadingFallback />}>
              <Routes>
                {routesConfig.map((routeInfo: IRoute, index: number) => {
                  if (routeInfo?.isPrivateRoute) {
                    return (
                      <Route
                        key={index}
                        path={routeInfo?.path}
                        element={
                          <RequireAuth isFullScreen={routeInfo?.isFullScreen}>
                            {routeInfo?.element}
                          </RequireAuth>
                        }
                      />
                    );
                  }

                  return <Route key={index} {...routeInfo} />;
                })}
              </Routes>
            </Suspense>
          </HashRouter>
        </ThemeProvider>
      </AntApp>
    </ConfigProvider>
  );
};

export default connect(
  (state: RootState) => ({
    isLightMode: state?.Layout?.isLightMode,
  }),
  { actSetIsFullscreen },
)(AppRoute);
