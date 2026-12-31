import { connect } from "react-redux";
import { actSetWorkflowAgentPanelOpen } from "@/redux/workflowRunner";
import { useTranslation } from "@/hook";
import GlassButton from "@/component/GlassButton";
import { SparkleIcon } from "@/component/Icon";
import { AgentBubbleWrapper } from "./style";

type IProps = {
  actSetWorkflowAgentPanelOpen: (payload: boolean) => void;
};

const AgentBubble = (props: IProps) => {
  const { translate } = useTranslation();

  return (
    <AgentBubbleWrapper>
      <GlassButton
        className="agent-bubble"
        onClick={() => props.actSetWorkflowAgentPanelOpen(true)}
      >
        <SparkleIcon className="spark" />
        <span>{translate("workflowAgent.askAgent")}</span>
      </GlassButton>
    </AgentBubbleWrapper>
  );
};

export default connect(null, { actSetWorkflowAgentPanelOpen })(AgentBubble);
