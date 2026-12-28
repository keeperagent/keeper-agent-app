import { useEffect, useRef, useState } from "react";
import { Button, Spin, Empty } from "antd";
import { IAgentHistoryItem } from "@/electron/type";
import { useGetAgentProfileHistory } from "@/hook/agentProfile";
import { useTranslation } from "@/hook/useTranslation";
import HistoryItem from "./HistoryItem";
import PipelineStepItem from "./PipelineStepItem";
import WorkflowAgentItem from "./WorkflowAgentItem";
import { HistoryWrapper } from "./style";

const PAGE_SIZE = 10;

type Props = {
  agentProfileId: number;
};

const HistoryTab = ({ agentProfileId }: Props) => {
  const { translate } = useTranslation();
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const {
    listItem,
    loading,
    hasMore,
    getAgentProfileHistory,
    loadMoreAgentProfileHistory,
  } = useGetAgentProfileHistory();
  const autoExpandAgentRef = useRef<number | null>(null);

  useEffect(() => {
    getAgentProfileHistory(agentProfileId, PAGE_SIZE);
  }, [agentProfileId]);

  // open the newest item once per agent
  useEffect(() => {
    const firstItem = listItem[0];
    if (!firstItem || autoExpandAgentRef.current === agentProfileId) {
      return;
    }
    autoExpandAgentRef.current = agentProfileId;
    setExpandedKeys(new Set([firstItem.key]));
  }, [listItem, agentProfileId]);

  const toggleExpand = (key: string) => {
    setExpandedKeys((previous) => {
      const next = new Set(previous);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  if (loading && listItem.length === 0) {
    return (
      <HistoryWrapper>
        <div className="loading-center">
          <Spin />
        </div>
      </HistoryWrapper>
    );
  }

  return (
    <HistoryWrapper>
      <div className="history-list">
        {!loading && listItem.length === 0 && (
          <div className="empty-center">
            <Empty description={translate("agent.noHistory")} />
          </div>
        )}

        {listItem.map((item: IAgentHistoryItem) => {
          if (item.kind === "pipelineStep" && item.step) {
            return (
              <PipelineStepItem
                key={item.key}
                step={item.step}
                isExpanded={expandedKeys.has(item.key)}
                onToggle={() => toggleExpand(item.key)}
              />
            );
          }
          if (item.workflowAgent) {
            return (
              <WorkflowAgentItem
                key={item.key}
                workflowAgent={item.workflowAgent}
              />
            );
          }
          if (item.taskExecution) {
            return (
              <HistoryItem
                key={item.key}
                execution={item.taskExecution}
                isExpanded={expandedKeys.has(item.key)}
                onToggle={() => toggleExpand(item.key)}
              />
            );
          }
          return null;
        })}

        {hasMore && (
          <div style={{ display: "flex", justifyContent: "center" }}>
            <Button
              loading={loading}
              onClick={() =>
                loadMoreAgentProfileHistory(agentProfileId, PAGE_SIZE)
              }
            >
              {translate("agent.loadMore")}
            </Button>
          </div>
        )}
      </div>
    </HistoryWrapper>
  );
};

export default HistoryTab;
