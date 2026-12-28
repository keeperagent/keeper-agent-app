import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, UIEvent } from "react";
import { Dropdown, Popconfirm } from "antd";
import type { MenuProps } from "antd";
import { useDroppable } from "@dnd-kit/core";
import {
  AgentTaskStatus,
  IAgentTask,
  IAgentTaskColumn,
  IAgentTaskFilter,
} from "@/electron/type";
import { AnimatedNumber } from "@/component";
import { useTranslation } from "@/hook/useTranslation";
import { TaskCard } from "../TaskCard";
import { ColumnWrapper } from "./style";

const LOAD_MORE_DISTANCE_PX = 400;

const getStatusColor = (status: AgentTaskStatus): string => {
  switch (status) {
    case AgentTaskStatus.INIT:
      return "#94a3b8";
    case AgentTaskStatus.IN_PROGRESS:
      return "#3b82f6";
    case AgentTaskStatus.DONE:
      return "#22c55e";
    case AgentTaskStatus.FAILED:
      return "#ef4444";
    case AgentTaskStatus.CANCELLED:
      return "#94a3b8";
    default:
      return "#94a3b8";
  }
};

export interface DroppableColumnProps {
  dropStatus: AgentTaskStatus;
  label: string;
  column?: IAgentTaskColumn;
  isFiltered: boolean;
  filter: IAgentTaskFilter;
  onLoadMore: () => void;
  activeDragId: string | null;
  isInvalidTarget: boolean;
  onEdit: (task: IAgentTask) => void;
  onDelete: (id: number) => void;
  onPin: (id: number, isPinned: boolean) => void;
  onRetry: (id: number) => void;
  onRerun: (id: number) => void;
  onPause?: (task: IAgentTask) => void;
  onResume?: (id: number) => void;
  onBulkDelete?: () => void;
  onBulkRetryAll?: () => void;
}

const DroppableColumn = ({
  dropStatus,
  label,
  column,
  isFiltered,
  filter,
  onLoadMore,
  activeDragId,
  isInvalidTarget,
  onEdit,
  onDelete,
  onPin,
  onRetry,
  onRerun,
  onPause,
  onResume,
  onBulkDelete,
  onBulkRetryAll,
}: DroppableColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: dropStatus });
  const { translate } = useTranslation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<"delete" | "retry" | null>(
    null,
  );
  const listTask = column?.listTask || [];
  const matchCount = column?.matchCount || 0;
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [filter]);

  const setBodyRef = useCallback(
    (node: HTMLDivElement | null) => {
      bodyRef.current = node;
      setNodeRef(node);
    },
    [setNodeRef],
  );

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
    const distanceToBottom = scrollHeight - scrollTop - clientHeight;
    if (
      listTask.length < matchCount &&
      distanceToBottom < LOAD_MORE_DISTANCE_PX
    ) {
      onLoadMore();
    }
  };

  const onBulkConfirm = () => {
    if (pendingAction === "delete" && onBulkDelete) {
      onBulkDelete();
    } else if (pendingAction === "retry" && onBulkRetryAll) {
      onBulkRetryAll();
    }
    setPendingAction(null);
  };

  const popconfirmTitle =
    pendingAction === "retry"
      ? translate("agentTask.retryAllFailed")
      : translate("agentTask.deleteAll");

  const popconfirmDescription =
    pendingAction === "retry"
      ? translate("agentTask.bulkRetryDescription")
      : translate("agentTask.bulkDeleteDescription");

  const buildColumnMenuItems = (): MenuProps["items"] => {
    const items: MenuProps["items"] = [];

    if (
      onBulkDelete &&
      matchCount > 0 &&
      (dropStatus === AgentTaskStatus.DONE ||
        dropStatus === AgentTaskStatus.FAILED ||
        dropStatus === AgentTaskStatus.CANCELLED)
    ) {
      items.push({
        key: "delete-all",
        danger: true,
        label: translate("agentTask.deleteAll"),
        onClick: () => {
          setDropdownOpen(false);
          setPendingAction("delete");
        },
      });
    }

    if (
      onBulkRetryAll &&
      matchCount > 0 &&
      dropStatus === AgentTaskStatus.FAILED
    ) {
      items.push({
        key: "retry-all",
        label: translate("agentTask.retryAllFailed"),
        onClick: () => {
          setDropdownOpen(false);
          setPendingAction("retry");
        },
      });
    }

    return items;
  };

  const columnMenuItems = buildColumnMenuItems();

  return (
    <ColumnWrapper
      isDragOver={isOver && !isInvalidTarget}
      isInvalidTarget={isInvalidTarget}
      style={{ "--status-color": getStatusColor(dropStatus) } as CSSProperties}
    >
      <div className="column-header">
        <div className="column-title-group">
          <span className="column-title">{label}</span>
        </div>

        <div className="column-header-right">
          <span className="column-count">
            <AnimatedNumber value={matchCount} />

            {isFiltered && (
              <Fragment>
                {" / "}
                <AnimatedNumber value={column?.totalCount || 0} />
              </Fragment>
            )}
          </span>

          {columnMenuItems?.length ? (
            <Popconfirm
              open={pendingAction !== null}
              title={popconfirmTitle}
              description={popconfirmDescription}
              okText={translate("yes")}
              cancelText={translate("no")}
              okButtonProps={{ danger: pendingAction === "delete" }}
              onConfirm={onBulkConfirm}
              onCancel={() => setPendingAction(null)}
              placement="bottomRight"
            >
              <Dropdown
                open={dropdownOpen}
                onOpenChange={setDropdownOpen}
                menu={{ items: columnMenuItems }}
                trigger={["click"]}
                placement="bottomRight"
              >
                <span className="column-menu-btn">⋮</span>
              </Dropdown>
            </Popconfirm>
          ) : null}
        </div>
      </div>

      <div ref={setBodyRef} className="column-body" onScroll={onScroll}>
        {column && listTask.length === 0 && (
          <div className="column-empty">
            {isFiltered
              ? translate("agentTaskColumnEmptyFiltered")
              : translate("agentTaskColumnEmpty")}
          </div>
        )}

        {listTask.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            onEdit={onEdit}
            onDelete={onDelete}
            onPin={onPin}
            onRetry={onRetry}
            onRerun={onRerun}
            onPause={onPause}
            onResume={onResume}
            isDragging={activeDragId === String(task.id)}
          />
        ))}
      </div>
    </ColumnWrapper>
  );
};

export default DroppableColumn;
