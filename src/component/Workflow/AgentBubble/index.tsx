import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { actSetWorkflowAgentPanelOpen } from "@/redux/workflowRunner";
import { useTranslation } from "@/hook";
import GlassButton from "@/component/GlassButton";
import { SparkleIcon } from "@/component/Icon";
import { AgentBubbleWrapper } from "./style";

type IProps = {
  isPanelOpen: boolean;
  actSetWorkflowAgentPanelOpen: (payload: boolean) => void;
};

const AgentBubble = (props: IProps) => {
  const { isPanelOpen } = props;
  const { translate } = useTranslation();

  if (isPanelOpen) {
    return null;
  }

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

export default connect(
  (state: RootState) => ({
    isPanelOpen: Boolean(state?.WorkflowRunner?.isWorkflowAgentPanelOpen),
  }),
  { actSetWorkflowAgentPanelOpen },
)(AgentBubble);
