import { useState } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { AGENT_LAYOUT_MODE, actSetLayoutMode } from "@/redux/agent";
import { TradeIcon, ChatIcon } from "./icon";
import { Wrapper } from "./style";

const LIST_LAYOUT = [
  {
    mode: AGENT_LAYOUT_MODE.TRADE_OPTIMIZE,
    icon: <TradeIcon />,
    nameKey: "agent.trade",
    labelKey: "agent.tradeOptimizeView",
  },
  {
    mode: AGENT_LAYOUT_MODE.CHAT_OPTIMIZE,
    icon: <ChatIcon />,
    nameKey: "agent.chat",
    labelKey: "agent.chatOptimizeView",
  },
];

type IProps = {
  layoutMode: AGENT_LAYOUT_MODE;
  isLightMode: boolean;
  actSetLayoutMode: (payload: AGENT_LAYOUT_MODE) => void;
};

const LayoutSwitch = (props: IProps) => {
  const { layoutMode, isLightMode } = props;
  const { translate } = useTranslation();
  const [isClicked, setIsClicked] = useState(false);

  const onSelect = (mode: AGENT_LAYOUT_MODE) => {
    if (mode === layoutMode) {
      return;
    }
    setIsClicked(true);
    props?.actSetLayoutMode(mode);
  };

  const listClass = [
    layoutMode === AGENT_LAYOUT_MODE.CHAT_OPTIMIZE ? "is-chat" : "is-trade",
    isLightMode ? "light" : "",
    isClicked ? "animated" : "",
  ];

  return (
    <Wrapper className={listClass.join(" ")}>
      <div className="pill" />

      {LIST_LAYOUT.map((layout) => {
        const isActive = layout.mode === layoutMode;

        return (
          <button
            key={layout.mode}
            type="button"
            className={isActive ? "active" : ""}
            aria-label={translate(layout.labelKey)}
            aria-pressed={isActive}
            onClick={() => onSelect(layout.mode)}
          >
            {layout.icon}
            <span className="name">
              <span>{translate(layout.nameKey)}</span>
            </span>
          </button>
        );
      })}
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    layoutMode: state?.Agent?.layoutMode,
    isLightMode: state?.Layout?.isLightMode,
  }),
  { actSetLayoutMode },
)(LayoutSwitch);
