import { useEffect, useMemo, useRef, useState } from "react";
import { connect } from "react-redux";
import _ from "lodash";
import { Alert, Button, Select, Switch, Tooltip, message } from "antd";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { actSetPageName } from "@/redux/layout";
import { actSetSelectedTask } from "@/redux/agentTask";
import { RootState } from "@/redux/store";
import {
  IAgentTask,
  IAgentTaskColumn,
  IAgentTaskFilter,
  IAgentProfile,
  IPreference,
  AgentTaskStatus,
  AgentTaskPriority,
  LLMProvider,
} from "@/electron/type";
import {
  useGetAgentTaskBoard,
  useGetSelectedTaskDetail,
  useUpdateAgentTask,
  useDeleteAgentTask,
  useDeleteAllAgentTask,
  useRetryFailedAgentTask,
  usePauseAgentTask,
  useRerunAgentTask,
  useAgentTaskRealtime,
} from "@/hook/agentTask";
import { AGENT_TASK_COLUMNS } from "@/config/agentTask";
import { useGetListAgentProfile } from "@/hook/agentProfile";
import { useUpdatePreference } from "@/hook";
import { useTranslation } from "@/hook/useTranslation";
import { SearchInput } from "@/component";
import { ModalAgentTask } from "./ModalAgentTask";
import { TaskCardDragOverlay } from "./TaskCard";
import { Wrapper, OptionWrapper } from "./style";
import DroppableColumn from "./DroppableColumn";
import LastUpdated from "./LastUpdated";

const TASK_PER_LOAD = 30;
const SEARCH_DELAY_MS = 300;
const RELOAD_DELAY_MS = 500; // many changes at once make one reload

const PRIORITY_FILTER_OPTIONS = [
  { label: "Urgent", value: AgentTaskPriority.URGENT },
  { label: "High", value: AgentTaskPriority.HIGH },
  { label: "Medium", value: AgentTaskPriority.MEDIUM },
  { label: "Low", value: AgentTaskPriority.LOW },
];

const isLLMConfigured = (
  preference: IPreference | null,
  provider: LLMProvider,
): boolean => {
  if (!preference) {
    return false;
  }

  switch (provider) {
    case LLMProvider.CLAUDE:
      return (
        Boolean(preference.useClaudeCLI) ||
        (Boolean(preference.anthropicApiKey) &&
          Boolean(preference.anthropicModel))
      );
    case LLMProvider.OPENAI:
      return (
        Boolean(preference.useCodexCLI) ||
        (Boolean(preference.openAIApiKey) && Boolean(preference.openAIModel))
      );
    case LLMProvider.GEMINI:
      return (
        Boolean(preference.googleGeminiApiKey) &&
        Boolean(preference.googleGeminiModel)
      );
    case LLMProvider.OPENROUTER:
      return (
        Boolean(preference.openRouterApiKey) &&
        Boolean(preference.openRouterModel)
      );
    case LLMProvider.OLLAMA:
      return Boolean(preference.ollamaModel);
    default:
      return false;
  }
};

const getFirstLimit = (): Record<string, number> =>
  Object.fromEntries(
    AGENT_TASK_COLUMNS.map((column) => [column.key, TASK_PER_LOAD]),
  );

const AgentTaskPage = (props: any) => {
  const {
    taskBoard,
    listAgentProfile,
    preference,
    selectedTask,
    actSetPageName,
    actSetSelectedTask,
  } = props;
  const { translate } = useTranslation();

  const { getAgentTaskBoard } = useGetAgentTaskBoard();
  const { getSelectedTaskDetail } = useGetSelectedTaskDetail();
  const { getListAgentProfile } = useGetListAgentProfile();
  const { updateAgentTask } = useUpdateAgentTask();
  const { deleteAgentTask } = useDeleteAgentTask();
  const { deleteAllAgentTask } = useDeleteAllAgentTask();
  const { retryFailedAgentTask, retryAllFailedAgentTask } =
    useRetryFailedAgentTask();
  const { pauseAgentTask } = usePauseAgentTask();
  const { rerunAgentTask } = useRerunAgentTask();
  const { updatePreference } = useUpdatePreference();

  const mainAgentProvider = useMemo((): LLMProvider => {
    const mainProfile = (listAgentProfile || []).find(
      (profile: IAgentProfile) => profile.isMainAgent,
    );
    return (mainProfile?.llmProvider as LLMProvider) || LLMProvider.CLAUDE;
  }, [listAgentProfile]);

  const [modalOpen, setModalOpen] = useState(false);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [activeDragStatus, setActiveDragStatus] =
    useState<AgentTaskStatus | null>(null);
  const [searchText, setSearchText] = useState("");
  const [filter, setFilter] = useState<IAgentTaskFilter>({});
  // column key -> how many tasks to load, grows by 30 when the user scrolls
  const limitRef = useRef(getFirstLimit());
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
  );

  useEffect(() => {
    actSetPageName(translate("sidebar.agentTask"));
  }, [translate]);

  useEffect(() => {
    getListAgentProfile({ page: 1, pageSize: 200 });
  }, []);

  const loadColumn = (listKey: AgentTaskStatus[]) => {
    const listColumn = AGENT_TASK_COLUMNS.filter((column) =>
      listKey.includes(column.key),
    ).map(({ key, listStatus }) => ({
      key,
      listStatus,
      limit: limitRef.current[key],
    }));
    getAgentTaskBoard(listColumn, filter);
  };

  const loadAllColumn = () => {
    loadColumn(AGENT_TASK_COLUMNS.map((column) => column.key));
  };

  useEffect(() => {
    const keyword = searchText.trim();
    const timer = setTimeout(() => {
      setFilter((oldFilter) =>
        (oldFilter.keyword || "") === keyword
          ? oldFilter
          : { ...oldFilter, keyword },
      );
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    limitRef.current = getFirstLimit();
    loadAllColumn();
  }, [filter]);

  const onLoadMore = (key: AgentTaskStatus) => {
    const column: IAgentTaskColumn | undefined = taskBoard.column[key];
    if (!column || column.listTask.length < limitRef.current[key]) {
      return;
    }
    limitRef.current[key] += TASK_PER_LOAD;
    loadColumn([key]);
  };

  const reloadRef = useRef<() => void>(() => {});
  reloadRef.current = () => {
    loadAllColumn();
    if (selectedTask?.id) {
      getSelectedTaskDetail(selectedTask.id);
    }
  };
  const onTasksChanged = useMemo(
    () => _.throttle(() => reloadRef.current(), RELOAD_DELAY_MS),
    [],
  );
  useEffect(() => () => onTasksChanged.cancel(), []);
  useAgentTaskRealtime(onTasksChanged);

  const hasActiveFilter = Boolean(
    filter.keyword || filter.priority || filter.assignedAgentId,
  );
  const isAgentTaskPaused = Boolean(preference?.isStopAllAgentTask);

  const onToggleAgentTask = async (checked: boolean) => {
    await updatePreference({
      id: preference?.id,
      isStopAllAgentTask: !checked,
    });

    if (checked) {
      message.info(translate("agentTaskResumedMessage"));
    } else {
      message.warning(translate("agentTaskPausedMessage"));
    }
  };

  const onPinAgentTask = (id: number, isPinned: boolean) => {
    updateAgentTask(id, { isPinned });
  };

  const onResumeAgentTask = (id: number) => {
    updateAgentTask(id, { status: AgentTaskStatus.INIT });
  };

  const onPauseAgentTask = (task: IAgentTask) => {
    if (task.id) {
      pauseAgentTask(task.id);
    }
  };

  const onRerunAgentTask = (id: number) => {
    rerunAgentTask(id);
  };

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

  const isValidDropTarget = (dropStatus: AgentTaskStatus): boolean => {
    if (!activeDragStatus) {
      return true;
    }
    if (activeDragStatus === AgentTaskStatus.CANCELLED) {
      return dropStatus === AgentTaskStatus.INIT;
    }
    return true;
  };

  const onDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null);
    setActiveDragStatus(null);
    const { active, over } = event;
    if (!over) {
      return;
    }

    const draggedTaskId = Number(active.id);
    const newStatus = over.id as AgentTaskStatus;

    const draggedTask = findTask(draggedTaskId);

    if (draggedTask?.status === newStatus) {
      return;
    }

    if (
      draggedTask?.status === AgentTaskStatus.CANCELLED &&
      newStatus !== AgentTaskStatus.INIT
    ) {
      return;
    }

    updateAgentTask(draggedTaskId, { status: newStatus });
  };

  const activeDragTask =
    activeDragId != null ? findTask(Number(activeDragId)) : null;

  const agentOptions = (listAgentProfile || []).map((agent: any) => ({
    label: agent.name,
    value: agent.id,
    activeCount: taskBoard.runningCount[agent.id] || 0,
    description: agent.description || "",
    llmProvider: agent.llmProvider || LLMProvider.CLAUDE,
  }));

  return (
    <Wrapper>
      <div className="header">
        <div className="header-filters">
          <SearchInput
            placeholder={translate("agentTaskFilterSearchPlaceholder")}
            value={searchText}
            onChange={setSearchText}
            style={{ width: "30rem" }}
          />

          <Select
            className="filter-select custom-select"
            placeholder={translate("agentTaskFilterPriorityPlaceholder")}
            options={PRIORITY_FILTER_OPTIONS}
            value={filter.priority}
            onChange={(value) => setFilter({ ...filter, priority: value })}
            allowClear
            size="large"
          />

          <Select
            className="filter-select custom-select"
            placeholder={translate("agentTaskFilterAgentPlaceholder")}
            options={agentOptions}
            value={filter.assignedAgentId}
            onChange={(value) =>
              setFilter({ ...filter, assignedAgentId: value })
            }
            allowClear
            size="large"
            optionRender={(option) => (
              <OptionWrapper>
                <div className="name">{option.data.label}</div>
                <div className="description">
                  {option.data.activeCount > 0
                    ? `${option.data.activeCount} active task${option.data.activeCount > 1 ? "s" : ""}`
                    : translate("agentTaskNoActiveTasksLabel")}
                </div>
              </OptionWrapper>
            )}
          />

          <Tooltip
            title={
              isAgentTaskPaused
                ? translate("agentTaskSwitchPaused")
                : translate("agentTaskSwitchActive")
            }
          >
            <Switch
              checkedChildren={translate("schedule.switchOn")}
              unCheckedChildren={translate("schedule.switchOff")}
              onChange={onToggleAgentTask}
              checked={!isAgentTaskPaused}
            />
          </Tooltip>
        </div>

        <div className="header-right">
          <LastUpdated taskBoard={taskBoard} />

          <Button type="primary" onClick={onOpenCreate}>
            {translate("agentTaskNewTaskButton")}
          </Button>
        </div>
      </div>

      {!isLLMConfigured(preference, mainAgentProvider) && (
        <Alert
          type="warning"
          title={translate("agentTaskLlmNotConfiguredWarning")}
          showIcon
        />
      )}

      <DndContext
        sensors={sensors}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      >
        <div className="board">
          {AGENT_TASK_COLUMNS.map((column) => (
            <DroppableColumn
              key={column.key}
              dropStatus={column.key}
              label={translate(column.labelKey)}
              column={taskBoard.column[column.key]}
              isFiltered={hasActiveFilter}
              filter={filter}
              onLoadMore={() => onLoadMore(column.key)}
              activeDragId={activeDragId}
              isInvalidTarget={
                Boolean(activeDragStatus) && !isValidDropTarget(column.key)
              }
              onEdit={onOpenEdit}
              onDelete={deleteAgentTask}
              onPin={onPinAgentTask}
              onRetry={retryFailedAgentTask}
              onRerun={onRerunAgentTask}
              onPause={onPauseAgentTask}
              onResume={onResumeAgentTask}
              onBulkDelete={() => deleteAllAgentTask(column.listStatus, filter)}
              onBulkRetryAll={retryAllFailedAgentTask}
            />
          ))}
        </div>

        <DragOverlay>
          {activeDragTask ? (
            <TaskCardDragOverlay task={activeDragTask} />
          ) : null}
        </DragOverlay>
      </DndContext>

      <ModalAgentTask
        open={modalOpen}
        editingTask={selectedTask}
        onClose={onCloseModal}
      />
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    taskBoard: state?.AgentTask?.taskBoard,
    listAgentProfile: state?.AgentProfile?.listAgentProfile,
    preference: state?.Preference?.preference,
    selectedTask: state?.AgentTask?.selectedTask,
  }),
  { actSetPageName, actSetSelectedTask },
)(AgentTaskPage);
