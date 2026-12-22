import { useEffect } from "react";
import {
  useGetMainAgentSystemPrompt,
  useGetWorkflowAgentSystemPrompt,
} from "@/hook/agentProfile";
import { useTranslation } from "@/hook/useTranslation";
import PromptEditor from "../PromptEditor";

type Props = {
  isWorkflowAgent: boolean;
};

const BuiltInPromptTab = ({ isWorkflowAgent }: Props) => {
  const { translate, locale } = useTranslation();
  const mainAgent = useGetMainAgentSystemPrompt();
  const workflowAgent = useGetWorkflowAgentSystemPrompt();

  useEffect(() => {
    if (isWorkflowAgent) {
      workflowAgent.fetchSystemPrompt({ locale });
    } else {
      mainAgent.fetchSystemPrompt();
    }
  }, [isWorkflowAgent]);

  if (isWorkflowAgent) {
    return (
      <PromptEditor
        value={workflowAgent.systemPrompt}
        note={translate("agent.workflowSystemPromptReadOnly")}
      />
    );
  }

  return (
    <PromptEditor
      value={mainAgent.systemPrompt}
      note={translate("agent.systemPromptReadOnly")}
    />
  );
};

export default BuiltInPromptTab;
