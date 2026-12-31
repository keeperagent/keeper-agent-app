import { useEffect, useState } from "react";
import { connect } from "react-redux";
import { DndContext, DragOverlay } from "@dnd-kit/core";
import { actSetPageName } from "@/redux/layout";
import { actSetSelectedTask } from "@/redux/agentTask";
import { RootState } from "@/redux/store";
import { IAgentTask, IAgentTaskBoard } from "@/electron/type";
import {
  useDeleteAllAgentTask,
  useGetSelectedTaskDetail,
  useRetryAllFailedAgentTask,
  useSendAgentTaskAction,
  useUpdateAgentTask,
} from "@/hook/agentTask";
import { AGENT_TASK_COLUMNS } from "@/config/agentTask";
import { useTranslation } from "@/hook/useTranslation";
import BoardHeader from "./BoardHeader";
import { useBoardMotion } from "./BoardMotion/useBoardMotion";
import DragTilt from "./DragTilt";
import DroppableColumn from "./DroppableColumn";
import { ModalAgentTask } from "./ModalAgentTask";
import { TaskCardDragOverlay } from "./TaskCard";
import { useTaskActions } from "./useTaskActions";
import { useTaskBoard } from "./useTaskBoard";
import { useTaskDrag } from "./useTaskDrag";
import { Wrapper } from "./style";

type IProps = {
  taskBoard: IAgentTaskBoard;
  selectedTask: IAgentTask | null;
  actSetPageName: (pageName: string) => void;
  actSetSelectedTask: (task: IAgentTask | null) => void;
};

const AgentTaskPage = (props: IProps) => {
  const { taskBoard, selectedTask, actSetPageName, actSetSelectedTask } = props;
  const { translate } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);

  const { getSelectedTaskDetail } = useGetSelectedTaskDetail();
  const { deleteAllAgentTask } = useDeleteAllAgentTask();
  const { retryAllFailedAgentTask } = useRetryAllFailedAgentTask();
  const { sendAgentTaskAction } = useSendAgentTaskAction();
  const taskUpdate = useUpdateAgentTask();

  const { searchText, setSearchText, filter, setFilter, onLoadMore } =
    useTaskBoard(taskBoard, getSelectedTaskDetail, selectedTask?.id);
  const { boardRef, dropCard, markDuplicate } = useBoardMotion(
    taskBoard,
    filter,
  );
  const {
    sensors,
    dragTiltRef,
    activeDragId,
    activeDragTask,
    isInvalidTarget,
    isDropBlocked,
    onDragStart,
    onDragOver,
    onDragEnd,
  } = useTaskDrag(taskBoard, dropCard, sendAgentTaskAction);

  useEffect(() => {
    actSetPageName(translate("sidebar.agentTask"));
  }, [translate]);

  const onOpenCreate = () => {
    actSetSelectedTask(null);
    setModalOpen(true);
  };

  const onOpenEdit = (task: IAgentTask) => {
    actSetSelectedTask(task);
    setModalOpen(true);
    getSelectedTaskDetail(task.id!);
  };

  const onCloseModal = () => {
    setModalOpen(false);
    setTimeout(() => actSetSelectedTask(null), 300);
  };

  const actions = useTaskActions({
    onEdit: onOpenEdit,
    markDuplicate,
    updateAgentTask: taskUpdate.updateAgentTask,
    sendAgentTaskAction,
  });
  const isFiltered = Boolean(
    filter.keyword || filter.priority || filter.assignedAgentId,
  );

  return (
    <Wrapper>
      <BoardHeader
        taskBoard={taskBoard}
        searchText={searchText}
        onChangeSearchText={setSearchText}
        filter={filter}
        onChangeFilter={setFilter}
        onCreate={onOpenCreate}
      />

      <DndContext
        sensors={sensors}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
      >
        <div className="board" ref={boardRef}>
          {AGENT_TASK_COLUMNS.map((column) => (
            <DroppableColumn
              key={column.key}
              dropStatus={column.key}
              label={translate(column.labelKey)}
              column={taskBoard.column[column.key]}
              isFiltered={isFiltered}
              filter={filter}
              onLoadMore={() => onLoadMore(column.key)}
              activeDragId={activeDragId}
              isInvalidTarget={isInvalidTarget(column.key)}
              actions={actions}
              onBulkDelete={() => deleteAllAgentTask(column.listStatus, filter)}
              onBulkRetryAll={() => retryAllFailedAgentTask(filter)}
            />
          ))}
        </div>

        <DragOverlay
          dropAnimation={null}
          style={{ cursor: isDropBlocked ? "not-allowed" : "grabbing" }}
        >
          {activeDragTask ? (
            <DragTilt tiltRef={dragTiltRef}>
              <TaskCardDragOverlay task={activeDragTask} />
            </DragTilt>
          ) : null}
        </DragOverlay>
      </DndContext>

      <ModalAgentTask
        open={modalOpen}
        editingTask={selectedTask}
        taskUpdate={taskUpdate}
        onClose={onCloseModal}
      />
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    taskBoard: state?.AgentTask?.taskBoard,
    selectedTask: state?.AgentTask?.selectedTask,
  }),
  { actSetPageName, actSetSelectedTask },
)(AgentTaskPage);
