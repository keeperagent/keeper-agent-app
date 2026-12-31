import _ from "lodash";
import { Op, col, fn, literal } from "sequelize";
import {
  IAgentTask,
  IAgentTaskAnalytics,
  IAgentTaskBoard,
  IAgentTaskChange,
  IAgentTaskColumn,
  IAgentTaskColumnRequest,
  IAgentTaskFilter,
  AgentTaskStatus,
  FailureType,
  IFailureItem,
} from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { formatAgentTask } from "@/electron/service/formatData";
import { MONEY_SENT_MESSAGE } from "@/electron/service/agentTask/rule";
import { AgentTaskModel, AgentProfileModel } from "./index";

const PRIORITY_ORDER = literal(
  `CASE priority WHEN 'URGENT' THEN 4 WHEN 'HIGH' THEN 3 WHEN 'MEDIUM' THEN 2 WHEN 'LOW' THEN 1 ELSE 0 END`,
);

// newest finished task first. 0 for the other tasks, so they sort by createAt
const FINISHED_AT = literal(
  `CASE
    WHEN AgentTask.status IN ('DONE', 'FAILED') THEN COALESCE(AgentTask.completedAt, AgentTask.updateAt)
    WHEN AgentTask.status IN ('CANCELLED', 'EXPIRED') THEN COALESCE(AgentTask.cancelledAt, AgentTask.updateAt)
    ELSE 0
  END`,
);

const buildFilter = (filter: IAgentTaskFilter): any => {
  const { keyword, priority, assignedAgentId } = filter;
  const where: any = {};
  if (keyword) {
    where[Op.or] = [
      { title: { [Op.like]: `%${keyword}%` } },
      { description: { [Op.like]: `%${keyword}%` } },
    ];
  }
  if (priority) {
    where.priority = priority;
  }
  if (assignedAgentId) {
    where.assignedAgentId = assignedAgentId;
  }
  return where;
};

class AgentTaskDB {
  async getAgentTaskBoard(
    listColumn: IAgentTaskColumnRequest[],
    filter: IAgentTaskFilter,
  ): Promise<[IAgentTaskBoard | null, Error | null]> {
    try {
      const [listColumnTask, matchCount, totalCount, runningCount] =
        await Promise.all([
          Promise.all(
            listColumn.map((column) => this.getColumnTask(column, filter)),
          ),
          this.countTaskBy("status", buildFilter(filter)),
          this.countTaskBy("status", {}),
          this.countTaskBy("assignedAgentId", {
            status: AgentTaskStatus.IN_PROGRESS,
            assignedAgentId: { [Op.not]: null },
          }),
        ]);

      const column: Record<string, IAgentTaskColumn> = {};
      listColumn.forEach(({ key, listStatus }, index) => {
        column[key] = {
          listTask: listColumnTask[index],
          matchCount: _.sumBy(listStatus, (status) => matchCount[status] || 0),
          totalCount: _.sumBy(listStatus, (status) => totalCount[status] || 0),
        };
      });
      return [{ column, runningCount }, null];
    } catch (err: any) {
      logEveryWhere({ message: `getAgentTaskBoard() error: ${err?.message}` });
      return [null, err];
    }
  }

  private async getColumnTask(
    column: IAgentTaskColumnRequest,
    filter: IAgentTaskFilter,
  ): Promise<IAgentTask[]> {
    const list = await AgentTaskModel.findAll({
      where: { ...buildFilter(filter), status: column.listStatus },
      attributes: { exclude: ["result", "errorMessage", "metadata"] },
      order: [
        ["isPinned", "DESC"],
        [FINISHED_AT, "DESC"],
        ["createAt", "DESC"],
        ["id", "DESC"],
      ],
      limit: column.limit,
      include: [
        {
          model: AgentProfileModel,
          as: "assignedAgent",
          attributes: ["id", "name", "description", "llmProvider"],
          required: false,
        },
      ],
    });
    return list.map((item: any) => formatAgentTask(item.toJSON()));
  }

  // e.g. countTaskBy("status", {}) returns { DONE: 1000, FAILED: 250 }
  private async countTaskBy(
    field: string,
    where: any,
  ): Promise<Record<string, number>> {
    const listRow: any[] = await AgentTaskModel.findAll({
      where,
      attributes: [field, [fn("COUNT", col("id")), "taskCount"]],
      group: [field],
      raw: true,
    });
    return Object.fromEntries(
      listRow.map((row) => [row[field], Number(row.taskCount)]),
    );
  }

  async getListAgentTask(filter?: {
    taskIds?: number[];
    agentIds?: number[];
  }): Promise<[IAgentTask[] | null, Error | null]> {
    try {
      const where: any = {};
      if (filter?.taskIds?.length || filter?.agentIds?.length) {
        const conditions = [];
        if (filter.taskIds?.length) {
          conditions.push({ id: { [Op.in]: filter.taskIds } });
        }
        if (filter.agentIds?.length) {
          conditions.push({ assignedAgentId: { [Op.in]: filter.agentIds } });
        }
        where[Op.or] = conditions;
      }
      const list = await AgentTaskModel.findAll({
        where,
        order: [["createAt", "DESC"]],
        include: [
          {
            model: AgentProfileModel,
            as: "assignedAgent",
            required: false,
          },
          {
            model: AgentProfileModel,
            as: "creatorAgent",
            required: false,
          },
        ],
      });
      return [list.map((item: any) => formatAgentTask(item.toJSON())), null];
    } catch (err: any) {
      logEveryWhere({ message: `getListAgentTask() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getOneAgentTask(
    id: number,
  ): Promise<[IAgentTask | null, Error | null]> {
    try {
      const data = await AgentTaskModel.findOne({
        where: { id },
        include: [
          {
            model: AgentProfileModel,
            as: "assignedAgent",
            required: false,
          },
          {
            model: AgentProfileModel,
            as: "creatorAgent",
            required: false,
          },
        ],
      });
      if (!data) {
        return [null, null];
      }
      return [formatAgentTask(data.toJSON()), null];
    } catch (err: any) {
      logEveryWhere({ message: `getOneAgentTask() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getTasksByStatus(
    status: AgentTaskStatus,
  ): Promise<[IAgentTask[] | null, Error | null]> {
    try {
      const list = await AgentTaskModel.findAll({
        where: { status },
        order: [
          [PRIORITY_ORDER, "DESC"],
          [literal("CASE WHEN dueAt IS NULL THEN 1 ELSE 0 END"), "ASC"],
          ["dueAt", "ASC"],
          ["createAt", "ASC"],
        ],
      });
      return [list.map((item: any) => formatAgentTask(item.toJSON())), null];
    } catch (err: any) {
      logEveryWhere({ message: `getTasksByStatus() error: ${err?.message}` });
      return [null, err];
    }
  }

  async createAgentTask(
    data: IAgentTaskChange,
  ): Promise<[IAgentTask | null, Error | null]> {
    try {
      const task = await AgentTaskModel.create(
        {
          ...data,
          metadata: JSON.stringify(data.metadata || {}),
          result: data.result ? JSON.stringify(data.result) : null,
          createAt: new Date().getTime(),
          updateAt: new Date().getTime(),
        } as any,
        { raw: false },
      );
      return await this.getOneAgentTask((task as any).id);
    } catch (err: any) {
      logEveryWhere({ message: `createAgentTask() error: ${err?.message}` });
      return [null, err];
    }
  }

  /**
   * The only function that changes a task, call it from agentTaskService.
   * It saves only the tasks that still have the values of @match.
   * Example: changeAgentTask(5, { status: PAUSED }, { status: INIT })
   */
  async changeAgentTask(
    id: number | number[],
    match: IAgentTaskChange,
    data: IAgentTaskChange,
  ): Promise<[number, Error | null]> {
    try {
      const change: Record<string, any> = { ...data, updateAt: Date.now() };
      ["metadata", "result"].forEach((field) => {
        if (change[field] !== undefined) {
          change[field] = JSON.stringify(change[field]);
        }
      });
      const [count] = await AgentTaskModel.update(change, {
        where: { ...match, id } as any,
      });
      return [count, null];
    } catch (err: any) {
      logEveryWhere({ message: `changeAgentTask() error: ${err?.message}` });
      return [0, err];
    }
  }

  async getListTaskId(
    listStatus: AgentTaskStatus[],
    filter: IAgentTaskFilter = {},
  ): Promise<[number[], Error | null]> {
    try {
      const listTask: any[] = await AgentTaskModel.findAll({
        where: { ...buildFilter(filter), status: listStatus },
        attributes: ["id"],
        raw: true,
      });
      return [_.map(listTask, "id"), null];
    } catch (err: any) {
      logEveryWhere({ message: `getListTaskId() error: ${err?.message}` });
      return [[], err];
    }
  }

  // failed tasks that sent no money, see MONEY_SENT_MESSAGE
  async getListSafeRetryTaskId(
    filter: IAgentTaskFilter,
  ): Promise<[number[], Error | null]> {
    try {
      const listTask: any[] = await AgentTaskModel.findAll({
        where: { ...buildFilter(filter), status: AgentTaskStatus.FAILED },
        attributes: ["id", "errorMessage"],
        raw: true,
      });
      const listSafeTask = listTask.filter(
        ({ errorMessage }) => !errorMessage?.startsWith(MONEY_SENT_MESSAGE),
      );
      return [_.map(listSafeTask, "id"), null];
    } catch (err: any) {
      logEveryWhere({
        message: `getListSafeRetryTaskId() error: ${err?.message}`,
      });
      return [[], err];
    }
  }

  // waiting or running tasks with a passed due date
  async getListOverdueTaskId(now: number): Promise<[number[], Error | null]> {
    try {
      const listTask: any[] = await AgentTaskModel.findAll({
        where: {
          status: [AgentTaskStatus.INIT, AgentTaskStatus.IN_PROGRESS],
          dueAt: { [Op.lt]: now },
        },
        attributes: ["id"],
        raw: true,
      });
      return [_.map(listTask, "id"), null];
    } catch (err: any) {
      logEveryWhere({
        message: `getListOverdueTaskId() error: ${err?.message}`,
      });
      return [[], err];
    }
  }

  async getListFailedTask(
    fromTimestamp: number,
  ): Promise<[IFailureItem[], Error | null]> {
    try {
      const listTask: any[] = await AgentTaskModel.findAll({
        where: {
          status: AgentTaskStatus.FAILED,
          [Op.or]: [
            { completedAt: { [Op.gte]: fromTimestamp } },
            {
              completedAt: { [Op.is]: null },
              updateAt: { [Op.gte]: fromTimestamp },
            },
          ],
        },
        attributes: ["id", "title", "errorMessage", "completedAt", "updateAt"],
        raw: true,
      });
      const listFailed = listTask.map((task) => ({
        type: FailureType.AGENT_TASK_FAILED,
        id: task.id,
        name: task.title || "",
        errorMessage: task.errorMessage,
        time: task.completedAt || task.updateAt,
      }));

      return [listFailed, null];
    } catch (err: any) {
      logEveryWhere({ message: `getListFailedTask() error: ${err?.message}` });
      return [[], err];
    }
  }

  // @listDayStart: midnight of each day to show, oldest first
  async getAgentTaskAnalytics(
    listDayStart: number[],
  ): Promise<[IAgentTaskAnalytics | null, Error | null]> {
    try {
      const fromTimestamp = listDayStart[0];
      const listRow: any[] = await AgentTaskModel.findAll({
        where: {
          status: [AgentTaskStatus.DONE, AgentTaskStatus.FAILED],
          [Op.or]: [
            { completedAt: { [Op.gte]: fromTimestamp } },
            {
              completedAt: { [Op.is]: null },
              updateAt: { [Op.gte]: fromTimestamp },
            },
          ],
        },
        attributes: ["status", "startedAt", "completedAt", "updateAt"],
        raw: true,
      });
      const [listDone, listFailed] = _.partition(listRow, {
        status: AgentTaskStatus.DONE,
      });

      const countByDay = (listTask: any[]): Record<string, number> =>
        _.countBy(listTask, (task) =>
          _.findLast(
            listDayStart,
            (date) => (task.completedAt || task.updateAt) >= date,
          ),
        );
      const doneByDay = countByDay(listDone);
      const failedByDay = countByDay(listFailed);

      const listDuration = listDone
        .filter((task) => task.completedAt && task.startedAt)
        .map((task) => task.completedAt - task.startedAt);

      // these two are the current numbers, not the ones of the period
      const pendingNow = await AgentTaskModel.count({
        where: { status: AgentTaskStatus.INIT },
      });
      const inProgressNow = await AgentTaskModel.count({
        where: { status: AgentTaskStatus.IN_PROGRESS },
      });

      return [
        {
          totalDone: listDone.length,
          totalFailed: listFailed.length,
          avgDurationMs: Math.round(_.mean(listDuration) || 0),
          pendingNow,
          inProgressNow,
          listDay: listDayStart.map((date) => ({
            date,
            done: doneByDay[date] || 0,
            failed: failedByDay[date] || 0,
          })),
        },
        null,
      ];
    } catch (err: any) {
      logEveryWhere({
        message: `getAgentTaskAnalytics() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async deleteAgentTask(
    listId: number[],
  ): Promise<[number | null, Error | null]> {
    try {
      const count = await AgentTaskModel.destroy({ where: { id: listId } });
      return [count, null];
    } catch (err: any) {
      logEveryWhere({ message: `deleteAgentTask() error: ${err?.message}` });
      return [null, err];
    }
  }
}

const agentTaskDB = new AgentTaskDB();
export { agentTaskDB };
