import { useState } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { AGENT_LAYOUT_MODE } from "@/redux/agent";
import { useTranslation } from "@/hook";
import ChartSkeleton from "./ChartSkeleton";
import { Wrapper, ChartFrame } from "./style";

const TokenChart = (props: any) => {
  const { isLightMode, tokenAddress = "", chainKey, layoutMode } = props;
  const { translate } = useTranslation();
  const [loadedSrc, setLoadedSrc] = useState("");

  // Dexscreener embed for the specific token pair.
  const theme = isLightMode ? "light" : "dark";
  const isTradeVisible = layoutMode === AGENT_LAYOUT_MODE.TRADE_OPTIMIZE;
  const trades = isTradeVisible ? "1" : "0";
  const commonParams = `embed=1&loadChartSettings=0&chartStyle=1&interval=30&trades=${trades}&theme=${theme}&chartTheme=${theme}`;

  const isPriceChart = Boolean(chainKey && tokenAddress);
  const src = isPriceChart
    ? `https://dexscreener.com/${chainKey}/${tokenAddress}?${commonParams}&tabs=0&info=0`
    : `https://dexscreener.com${chainKey ? `/${chainKey}` : ""}?${commonParams}&tabs=1&info=1`;

  return (
    <Wrapper>
      <ChartFrame
        title={translate("agent.dexscreenerChart")}
        src={src}
        sandbox="allow-scripts allow-same-origin allow-popups"
        allowFullScreen
        loading="lazy"
        onLoad={() => setLoadedSrc(src)}
      />

      <ChartSkeleton
        isVisible={loadedSrc !== src}
        isPriceChart={isPriceChart}
        isTradeVisible={isTradeVisible}
      />
    </Wrapper>
  );
};

export default connect((state: RootState) => {
  const profileId = state?.Agent?.selectedAgentProfile?.id;
  const context = profileId ? state?.Agent?.agentContextMap?.[profileId] : null;
  return {
    isLightMode: state?.Layout?.isLightMode,
    chainKey: context?.chainKey || "",
    tokenAddress: context?.tokenAddress || "",
    layoutMode: state?.Agent?.layoutMode,
  };
}, {})(TokenChart);
