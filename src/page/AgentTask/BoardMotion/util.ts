import { IAgentTaskBoard } from "@/electron/type";

export type BoardChange = {
  listMovedId: number[]; // now in another column
  listNewId: number[];
  listDeletedId: number[];
};

const getMapColumnKey = (board: IAgentTaskBoard): Map<number, string> => {
  const mapColumnKey = new Map<number, string>();
  Object.entries(board.column).forEach(([key, column]) => {
    column?.listTask.forEach((task) => mapColumnKey.set(task.id!, key));
  });
  return mapColumnKey;
};

const getMatchCount = (board: IAgentTaskBoard, key?: string): number =>
  (key && board.column[key]?.matchCount) || 0;

/**
 * What happened between two boards. A column shows only its first tasks, so a
 * task can also come or go because of the limit (e.g. 30 tasks). It is really
 * new or deleted only when the total of its column changed too.
 */
export const getBoardChange = (
  lastBoard: IAgentTaskBoard,
  board: IAgentTaskBoard,
): BoardChange => {
  const mapLastKey = getMapColumnKey(lastBoard);
  const mapKey = getMapColumnKey(board);
  const listId = Array.from(mapKey.keys());

  return {
    listMovedId: listId.filter(
      (id) => mapLastKey.has(id) && mapLastKey.get(id) !== mapKey.get(id),
    ),
    listNewId: listId.filter((id) => {
      const key = mapKey.get(id);
      return (
        !mapLastKey.has(id) &&
        getMatchCount(board, key) > getMatchCount(lastBoard, key)
      );
    }),
    listDeletedId: Array.from(mapLastKey.keys()).filter((id) => {
      const key = mapLastKey.get(id);
      return (
        !mapKey.has(id) &&
        getMatchCount(board, key) < getMatchCount(lastBoard, key)
      );
    }),
  };
};
