import type { ReactNode } from "react";
import { useState } from "react";
import { IAgentTask, AgentTaskStatus } from "@/electron/type";
import { useTranslation } from "@/hook";
import MarkdownContent from "@/component/MarkdownContent";
import TokenUsageBadge from "@/component/AgentChatView/TokenUsageBadge";
import SectionCard from "@/component/SectionCard";
import { ResultBody } from "./style";

const renderResultContent = (result: any): ReactNode => {
  if (
    result !== null &&
    typeof result === "object" &&
    typeof result.value === "string"
  ) {
    return <MarkdownContent content={result.value} />;
  }
  return <pre>{JSON.stringify(result, null, 2)}</pre>;
};

interface TaskResultProps {
  task: IAgentTask;
}

export const TaskResult = ({ task }: TaskResultProps) => {
  const { translate } = useTranslation();
  const [isOpen, setIsOpen] = useState(true);

  const isDone = task.status === AgentTaskStatus.DONE;
  const isFailed = task.status === AgentTaskStatus.FAILED;
  const hasResult = isDone && task.result != null;
  const hasError = isFailed && Boolean(task.errorMessage);

  if (!hasResult && !hasError) {
    return null;
  }

  const title = hasResult
    ? translate("agentTaskResultLabel")
    : translate("agentTaskErrorMessageLabel");

  return (
    <SectionCard
      title={title}
      extra={
        hasResult &&
        task.result?.tokenUsage && (
          <TokenUsageBadge turnUsage={task.result.tokenUsage} />
        )
      }
      isOpen={isOpen}
      setOpen={setIsOpen}
    >
      <ResultBody>
        {hasResult ? (
          renderResultContent(task.result)
        ) : (
          <pre>{task.errorMessage}</pre>
        )}
      </ResultBody>
    </SectionCard>
  );
};
