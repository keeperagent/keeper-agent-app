import { connect } from "react-redux";
import { Segmented, Tooltip } from "antd";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { ChartIcon, CommentIcon } from "@/component/Icon";
import { AGENT_LAYOUT_MODE, actSetLayoutMode } from "@/redux/agent";
import { Wrapper } from "./style";

const LayoutSwitch = (props: any) => {
  const { layoutMode, actSetLayoutMode } = props;
  const { translate } = useTranslation();

  return (
    <Wrapper>
      <Segmented
        options={[
          {
            value: AGENT_LAYOUT_MODE.TRADE_OPTIMIZE,
            label: (
              <Tooltip title={translate("agent.tradeOptimizeView")}>
                <span className="layout-icon">
                  <ChartIcon />
                </span>
              </Tooltip>
            ),
          },
          {
            value: AGENT_LAYOUT_MODE.CHAT_OPTIMIZE,
            label: (
              <Tooltip title={translate("agent.chatOptimizeView")}>
                <span className="layout-icon">
                  <CommentIcon />
                </span>
              </Tooltip>
            ),
          },
        ]}
        value={layoutMode}
        onChange={actSetLayoutMode}
      />
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    layoutMode: state?.Agent?.layoutMode,
  }),
  { actSetLayoutMode },
)(LayoutSwitch);
