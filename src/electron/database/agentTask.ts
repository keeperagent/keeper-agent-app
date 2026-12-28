import _ from "lodash";
import { Op, col, fn, literal } from "sequelize";
import {
  IAgentTask,
  IAgentTaskAnalytics,
  IAgentTaskBoard,
  IAgentTaskColumn,
  IAgentTaskColumnRequest,
  IAgentTaskFilter,
  AgentTaskStatus,
  FailureType,
  IFailureItem,
} from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { formatAgentTask } from "@/electron/service/formatData";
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

  async deleteAllAgentTask(
    listStatus: AgentTaskStatus[],
    filter: IAgentTaskFilter,
  ): Promise<[number | null, Error | null]> {
    try {
      const count = await AgentTaskModel.destroy({
        where: { ...buildFilter(filter), status: listStatus },
      });
      return [count, null];
    } catch (err: any) {
      logEveryWhere({ message: `deleteAllAgentTask() error: ${err?.message}` });
      return [null, err];
    }
  }

  // without @id it retries every failed task
  async retryFailedTask(id?: number): Promise<[number | null, Error | null]> {
    try {
      const where: any = { status: AgentTaskStatus.FAILED };
      if (id) {
        where.id = id;
      }
      const [count] = await AgentTaskModel.update(
        {
          status: AgentTaskStatus.INIT,
          claimedAt: null,
          startedAt: null,
          completedAt: null,
          errorMessage: null,
          retryCount: 0,
          updateAt: Date.now(),
        } as any,
        { where },
      );
      return [count, null];
    } catch (err: any) {
      logEveryWhere({ message: `retryFailedTask() error: ${err?.message}` });
      return [null, err];
    }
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
    data: Partial<IAgentTask>,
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

  async expireOverdueTasks(now: number): Promise<[number, Error | null]> {
    try {
      const [count] = await AgentTaskModel.update(
        { status: AgentTaskStatus.EXPIRED, updateAt: now } as any,
        {
          where: {
            status: [AgentTaskStatus.INIT, AgentTaskStatus.IN_PROGRESS],
            [Op.or]: [
              { dueAt: { [Op.lt]: now } },
              literal(
                `(ttlSeconds IS NOT NULL AND createAt + ttlSeconds * 1000 < ${now})`,
              ),
            ],
          },
        },
      );
      return [count, null];
    } catch (err: any) {
      logEveryWhere({
        message: `expireOverdueTasks() error: ${err?.message}`,
      });
      return [0, err];
    }
  }

  async requeueAllInProgressTasks(): Promise<[number, Error | null]> {
    try {
      const now = Date.now();
      const [count] = await AgentTaskModel.update(
        {
          status: AgentTaskStatus.INIT,
          assignedAgentId: null,
          claimedAt: null,
          startedAt: null,
          retryCount: literal("retryCount + 1"),
          updateAt: now,
        } as any,
        { where: { status: AgentTaskStatus.IN_PROGRESS } },
      );
      return [count, null];
    } catch (err: any) {
      logEveryWhere({
        message: `requeueAllInProgressTasks() error: ${err?.message}`,
      });
      return [0, err];
    }
  }

  async requeueStaleTasks(now: number): Promise<[number, Error | null]> {
    try {
      const [count] = await AgentTaskModel.update(
        {
          status: AgentTaskStatus.INIT,
          assignedAgentId: null,
          claimedAt: null,
          startedAt: null,
          retryCount: literal("retryCount + 1"),
          updateAt: now,
        } as any,
        {
          where: {
            status: AgentTaskStatus.IN_PROGRESS,
            [Op.and]: [
              literal("timeout IS NOT NULL"),
              literal(`updateAt < (${now} - timeout * 60000)`),
            ],
          },
        },
      );
      return [count, null];
    } catch (err: any) {
      logEveryWhere({ message: `requeueStaleTasks() error: ${err?.message}` });
      return [0, err];
    }
  }

  async countInProgressByAgent(
    agentId: number,
  ): Promise<[number, Error | null]> {
    try {
      const count = await AgentTaskModel.count({
        where: {
          assignedAgentId: agentId,
          status: AgentTaskStatus.IN_PROGRESS,
        },
      });
      return [count, null];
    } catch (err: any) {
      logEveryWhere({
        message: `countInProgressByAgent() error: ${err?.message}`,
      });
      return [0, err];
    }
  }

  async expireAgentTask(id: number): Promise<[boolean, Error | null]> {
    try {
      const [count] = await AgentTaskModel.update(
        {
          status: AgentTaskStatus.EXPIRED,
          updateAt: new Date().getTime(),
        } as any,
        {
          where: {
            id,
            status: [AgentTaskStatus.INIT, AgentTaskStatus.IN_PROGRESS],
          },
        },
      );
      return [count > 0, null];
    } catch (err: any) {
      logEveryWhere({ message: `expireAgentTask() error: ${err?.message}` });
      return [false, err];
    }
  }

  async updateAgentTask(
    id: number,
    data: Partial<IAgentTask>,
  ): Promise<[IAgentTask | null, Error | null]> {
    try {
      const where: any = { id };
      if (data.status !== undefined) {
        where.status = {
          [Op.notIn]: [
            AgentTaskStatus.DONE,
            AgentTaskStatus.FAILED,
            AgentTaskStatus.EXPIRED,
          ],
        };
      }
      const resetFields =
        data.status === AgentTaskStatus.INIT
          ? { claimedAt: null, startedAt: null }
          : {};
      await AgentTaskModel.update(
        _.omit(
          {
            ...data,
            ...resetFields,
            metadata:
              data.metadata !== undefined
                ? JSON.stringify(data.metadata)
                : undefined,
            result:
              data.result !== undefined
                ? JSON.stringify(data.result)
                : undefined,
            updateAt: new Date().getTime(),
          },
          ["id"],
        ) as any,
        { where },
      );
      return await this.getOneAgentTask(id);
    } catch (err: any) {
      logEveryWhere({ message: `updateAgentTask() error: ${err?.message}` });
      return [null, err];
    }
  }

  async claimAgentTask(
    taskId: number,
    agentId: number,
    maxConcurrent: number,
  ): Promise<[IAgentTask | null, Error | null]> {
    try {
      const [runningCount] = await this.countInProgressByAgent(agentId);
      if (runningCount >= maxConcurrent) {
        return [null, new Error("capacity_exceeded")];
      }

      const now = new Date().getTime();
      const [count] = await AgentTaskModel.update(
        {
          status: AgentTaskStatus.IN_PROGRESS,
          assignedAgentId: agentId,
          claimedAt: now,
          startedAt: now,
          updateAt: now,
        } as any,
        { where: { id: taskId, status: AgentTaskStatus.INIT } },
      );

      if (count === 0) {
        return [null, new Error("already_claimed")];
      }

      return await this.getOneAgentTask(taskId);
    } catch (err: any) {
      logEveryWhere({ message: `claimAgentTask() error: ${err?.message}` });
      return [null, err];
    }
  }

  async unassignTasksByAgentIds(
    agentIds: number[],
  ): Promise<[number, Error | null]> {
    try {
      const now = Date.now();
      const [count] = await AgentTaskModel.update(
        {
          assignedAgentId: null,
          status: AgentTaskStatus.INIT,
          claimedAt: null,
          startedAt: null,
          updateAt: now,
        } as any,
        {
          where: {
            assignedAgentId: { [Op.in]: agentIds },
            status: [AgentTaskStatus.INIT, AgentTaskStatus.IN_PROGRESS],
          },
        },
      );
      return [count, null];
    } catch (err: any) {
      logEveryWhere({
        message: `unassignTasksByAgentIds() error: ${err?.message}`,
      });
      return [0, err];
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
