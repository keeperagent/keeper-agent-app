import { useEffect, useMemo, useRef, useState } from "react";
import _ from "lodash";
import {
  AgentTaskStatus,
  IAgentTaskBoard,
  IAgentTaskColumn,
  IAgentTaskFilter,
} from "@/electron/type";
import { useAgentTaskRealtime, useGetAgentTaskBoard } from "@/hook/agentTask";
import { AGENT_TASK_COLUMNS } from "@/config/agentTask";

const TASK_PER_LOAD = 30;
const SEARCH_DELAY_MS = 300;
const RELOAD_DELAY_MS = 500; // many changes at once make one reload

const getFirstLimit = (): Record<string, number> =>
  Object.fromEntries(
    AGENT_TASK_COLUMNS.map((column) => [column.key, TASK_PER_LOAD]),
  );

export const useTaskBoard = (
  taskBoard: IAgentTaskBoard,
  getSelectedTaskDetail: (id: number) => void,
  selectedTaskId?: number,
) => {
  const { getAgentTaskBoard } = useGetAgentTaskBoard();
  const [searchText, setSearchText] = useState("");
  const [filter, setFilter] = useState<IAgentTaskFilter>({});
  // column key -> how many tasks to load, grows by 30 when the user scrolls
  const limitRef = useRef(getFirstLimit());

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
    if (selectedTaskId) {
      getSelectedTaskDetail(selectedTaskId);
    }
  };
  const onTasksChanged = useMemo(
    () => _.throttle(() => reloadRef.current(), RELOAD_DELAY_MS),
    [],
  );
  useEffect(() => () => onTasksChanged.cancel(), []);
  useAgentTaskRealtime(onTasksChanged);

  return { searchText, setSearchText, filter, setFilter, onLoadMore };
};
