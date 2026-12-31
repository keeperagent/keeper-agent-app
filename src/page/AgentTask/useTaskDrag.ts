import { useRef, useState } from "react";
import {
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  AgentTaskAction,
  AgentTaskStatus,
  IAgentTask,
  IAgentTaskBoard,
  IAgentTaskColumn,
} from "@/electron/type";
import { getTaskColumnKey } from "@/config/agentTask";
import { getDropAction } from "@/electron/service/agentTask/rule";
import type { useBoardMotion } from "./BoardMotion/useBoardMotion";

type IDropCard = ReturnType<typeof useBoardMotion>["dropCard"];

// drag a card to another column. For example, "To do" -> "Cancelled" cancels it
export const useTaskDrag = (
  taskBoard: IAgentTaskBoard,
  dropCard: IDropCard,
  sendAgentTaskAction: (id: number, action: AgentTaskAction) => void,
) => {
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [activeDragStatus, setActiveDragStatus] =
    useState<AgentTaskStatus | null>(null);
  // the column under the dragged card, null between two columns
  const [overColumnKey, setOverColumnKey] = useState<AgentTaskStatus | null>(
    null,
  );
  const dragTiltRef = useRef(0);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
  );

  const findTask = (taskId: number): IAgentTask | undefined => {
    const listColumn: IAgentTaskColumn[] = Object.values(taskBoard.column);
    return listColumn
      .flatMap((column) => column.listTask)
      .find((task) => task.id === taskId);
  };

  const onDragStart = (event: DragStartEvent) => {
    const draggedId = String(event.active.id);
    setActiveDragId(draggedId);
    const draggedTask = findTask(Number(draggedId));
    setActiveDragStatus(draggedTask?.status || null);
  };

  const onDragOver = ({ over }: DragOverEvent) => {
    setOverColumnKey((over?.id as AgentTaskStatus) || null);
  };

  const onDropCard = ({ active }: DragEndEvent, isAllowed: boolean) => {
    const place = active.rect.current.translated;
    if (place) {
      dropCard(
        Number(active.id),
        { left: place.left, top: place.top, tilt: dragTiltRef.current },
        isAllowed,
      );
    }
  };

  const onDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null);
    setActiveDragStatus(null);
    setOverColumnKey(null);
    const { active, over } = event;
    if (!over) {
      onDropCard(event, false);
      return;
    }

    const draggedTaskId = Number(active.id);
    const columnKey = over.id as AgentTaskStatus;

    // the status can change while the user drags: an agent starts or ends the task
    const status = findTask(draggedTaskId)?.status;
    const isSameColumn = status && getTaskColumnKey(status) === columnKey;
    const action =
      status && !isSameColumn ? getDropAction(status, columnKey) : undefined;
    if (!action) {
      onDropCard(event, false);
      return;
    }

    onDropCard(event, true);
    sendAgentTaskAction(draggedTaskId, action);
  };

  const isInvalidTarget = (columnKey: AgentTaskStatus): boolean => {
    if (!activeDragStatus) {
      return false;
    }
    return (
      getTaskColumnKey(activeDragStatus) !== columnKey &&
      !getDropAction(activeDragStatus, columnKey)
    );
  };

  return {
    sensors,
    dragTiltRef,
    activeDragId,
    activeDragTask: activeDragId ? findTask(Number(activeDragId)) : undefined,
    isInvalidTarget,
    isDropBlocked: Boolean(overColumnKey && isInvalidTarget(overColumnKey)),
    onDragStart,
    onDragOver,
    onDragEnd,
  };
};
