import { Tag } from "antd";
import { IWorkflowAgentHistory } from "@/electron/type";
import { formatTimeToDate } from "@/service/util";
import { useTranslation } from "@/hook/useTranslation";
import { statusColorMap } from "./PipelineStepItem";
import { HistoryItemWrapper } from "./HistoryItem/style";

type IProps = {
  workflowAgent: IWorkflowAgentHistory;
};

// one workflow run, e.g. "Daily swap  20 runs · 2 failed"
const WorkflowAgentItem = ({ workflowAgent }: IProps) => {
  const { translate } = useTranslation();
  const { execution, total, failed } = workflowAgent;
  const runUnit = translate(
    total === 1 ? "agentAnalytic.run" : "agentAnalytic.runs",
  );

  return (
    <HistoryItemWrapper>
      <div className="history-item-header" style={{ cursor: "default" }}>
        <Tag color={statusColorMap[execution.status || ""] || "default"}>
          {execution.status}
        </Tag>
        <span>{execution.workflow?.name || execution.pipeline?.name}</span>
        <span className="history-item-time">
          {total.toLocaleString()} {runUnit}
          {failed > 0 &&
            ` · ${failed.toLocaleString()} ${translate("agentAnalytic.failed")}`}
        </span>
        <span className="history-item-time">
          {formatTimeToDate(Number(execution.createAt))}
        </span>
      </div>
    </HistoryItemWrapper>
  );
};

export default WorkflowAgentItem;
