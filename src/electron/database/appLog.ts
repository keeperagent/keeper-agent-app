import { Op, literal } from "sequelize";
import _ from "lodash";
import {
  IAppLog,
  IGetListResponse,
  AppLogType,
  AppLogActorType,
  AgentScheduleStatus,
  StepType,
  PIPELINE_RUN_ACTION,
} from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import {
  AppLogModel,
  AgentTaskModel,
  CampaignModel,
  WorkflowModel,
  ScheduleModel,
  PipelineModel,
  PipelineStepModel,
} from "./index";

class AppLogDB {
  async getListAppLog({
    page,
    pageSize,
    searchText,
    logType,
    scheduleId,
    pipelineId,
    taskId,
    jobType,
  }: {
    page: number;
    pageSize: number;
    searchText?: string;
    logType?: AppLogType;
    scheduleId?: number;
    pipelineId?: number;
    taskId?: number;
    jobType?: string;
  }): Promise<[IGetListResponse<IAppLog> | null, Error | null]> {
    try {
      const conditions: any[] = [];

      if (logType) {
        conditions.push({ logType });
      } else {
        conditions.push({ logType: AppLogType.MCP });
      }
      if (logType === AppLogType.SCHEDULE) {
        conditions.push({
          [Op.or]: [
            { action: { [Op.is]: null } },
            { action: { [Op.ne]: PIPELINE_RUN_ACTION } },
          ],
        });
      }
      if (scheduleId) {
        conditions.push({ scheduleId });
      }
      if (pipelineId) {
        conditions.push({ pipelineId });
      }
      if (taskId) {
        conditions.push({ taskId });
      }
      if (jobType === StepType.AGENT) {
        conditions.push({ action: StepType.AGENT });
      } else if (jobType === StepType.WORKFLOW) {
        conditions.push({ action: StepType.WORKFLOW });
      }
      if (searchText) {
        conditions.push({
          [Op.or]: [
            { message: { [Op.like]: `%${searchText}%` } },
            { action: { [Op.like]: `%${searchText}%` } },
            { actorName: { [Op.like]: `%${searchText}%` } },
            { status: { [Op.like]: `%${searchText}%` } },
            { result: { [Op.like]: `%${searchText}%` } },
            { errorMessage: { [Op.like]: `%${searchText}%` } },
          ],
        });
      }

      const where = conditions.length > 0 ? { [Op.and]: conditions } : {};

      const [totalData, listData]: any = await Promise.all([
        AppLogModel.count({ where }),
        AppLogModel.findAll({
          where,
          order: [["createAt", "DESC"]],
          limit: pageSize,
          offset: (page - 1) * pageSize,
          include: [
            { model: CampaignModel, as: "campaign", required: false },
            { model: WorkflowModel, as: "workflow", required: false },
            { model: ScheduleModel, as: "schedule", required: false },
            { model: PipelineModel, as: "pipeline", required: false },
          ],
          raw: false,
        }),
      ]);

      const totalPage = Math.ceil(totalData / pageSize);
      const data = listData.map((item: any) => item.toJSON() as IAppLog);
      return [{ data, totalData, page, pageSize, totalPage }, null];
    } catch (err: any) {
      logEveryWhere({ message: `getListAppLog() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getOneAppLog(id: number): Promise<[IAppLog | null, Error | null]> {
    try {
      const data = await AppLogModel.findOne({ where: { id }, raw: false });
      if (!data) {
        return [null, null];
      }
      return [(data as any).toJSON() as IAppLog, null];
    } catch (err: any) {
      logEveryWhere({ message: `getOneAppLog() error: ${err?.message}` });
      return [null, err];
    }
  }

  async createAppLog(
    data: Partial<IAppLog>,
  ): Promise<[IAppLog | null, Error | null]> {
    try {
      const now = Date.now();
      const record = await AppLogModel.create({
        ..._.omit(data, ["id", "campaign", "workflow", "schedule"]),
        createAt: now,
        updateAt: now,
      } as any);
      return [(record as any).toJSON() as IAppLog, null];
    } catch (err: any) {
      logEveryWhere({ message: `createAppLog() error: ${err?.message}` });
      return [null, err];
    }
  }

  async updateAppLog(
    id: number,
    data: Partial<IAppLog>,
  ): Promise<[IAppLog | null, Error | null]> {
    try {
      await AppLogModel.update(
        {
          ..._.omit(data, ["id", "campaign", "workflow", "schedule"]),
          updateAt: Date.now(),
        } as any,
        { where: { id, logType: AppLogType.SCHEDULE } },
      );
      return this.getOneAppLog(id);
    } catch (err: any) {
      logEveryWhere({ message: `updateAppLog() error: ${err?.message}` });
      return [null, err];
    }
  }

  async deleteAppLog(listId: number[]): Promise<[number | null, Error | null]> {
    try {
      const count = await AppLogModel.destroy({ where: { id: listId } });
      return [count, null];
    } catch (err: any) {
      logEveryWhere({ message: `deleteAppLog() error: ${err?.message}` });
      return [null, err];
    }
  }

  async deleteAppLogCron(
    minTimestamp: number,
    logType?: AppLogType,
  ): Promise<boolean> {
    try {
      const where: any = logType
        ? {
            [Op.and]: [
              { logType },
              literal(`AppLogs.createAt < ${minTimestamp}`),
            ],
          }
        : literal(`AppLogs.createAt < ${minTimestamp}`);
      await AppLogModel.destroy({ where });
      return true;
    } catch (err: any) {
      logEveryWhere({ message: `deleteAppLogCron() error: ${err?.message}` });
      return false;
    }
  }

  async getListAppLogByAgentProfileId(
    agentProfileId: number,
    page: number,
    pageSize: number,
  ): Promise<[IGetListResponse<IAppLog> | null, Error | null]> {
    try {
      const steps: any[] = await PipelineStepModel.findAll({
        where: { agentProfileId },
        attributes: ["id"],
        raw: true,
      });
      const stepIds = steps.map((step) => step.id);

      const scheduleCondition = stepIds.length
        ? { logType: AppLogType.SCHEDULE, stepId: { [Op.in]: stepIds } }
        : null;
      const taskCondition = {
        logType: AppLogType.TASK,
        actorType: AppLogActorType.AGENT,
        actorId: agentProfileId,
      };
      const where: any = scheduleCondition
        ? { [Op.or]: [scheduleCondition, taskCondition] }
        : taskCondition;

      const [totalData, listData]: any = await Promise.all([
        AppLogModel.count({ where }),
        AppLogModel.findAll({
          where,
          order: [["createAt", "DESC"]],
          limit: pageSize,
          offset: (page - 1) * pageSize,
          include: [
            { model: ScheduleModel, as: "schedule", required: false },
            { model: AgentTaskModel, as: "task", required: false },
          ],
          raw: false,
        }),
      ]);

      const totalPage = Math.ceil(totalData / pageSize);
      const data = listData.map((item: any) => item.toJSON() as IAppLog);
      return [{ data, totalData, page, pageSize, totalPage }, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getListAppLogByAgentProfileId() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async resetRunningScheduleLogs(): Promise<void> {
    try {
      await AppLogModel.update(
        {
          status: AgentScheduleStatus.INTERRUPTED,
          errorMessage: "App restarted while job was running",
          finishedAt: Date.now(),
          updateAt: Date.now(),
        } as any,
        {
          where: {
            logType: AppLogType.SCHEDULE,
            status: AgentScheduleStatus.RUNNING,
          },
        },
      );
    } catch (err: any) {
      logEveryWhere({
        message: `resetRunningScheduleLogs() error: ${err?.message}`,
      });
    }
  }

  async getLatestStepLogsInRun(
    scheduleId: number,
    sinceTimestamp: number,
  ): Promise<[Map<number, IAppLog> | null, Error | null]> {
    try {
      const listRow: any[] = await AppLogModel.findAll({
        where: {
          logType: AppLogType.SCHEDULE,
          scheduleId,
          startedAt: { [Op.gte]: sinceTimestamp },
        },
        order: [["startedAt", "ASC"]],
        raw: false,
      });

      const latestByStepId = new Map<number, IAppLog>();
      listRow.forEach((row) => {
        const log = row.toJSON() as IAppLog;
        if (typeof log.stepId === "number") {
          latestByStepId.set(log.stepId, log);
        }
      });

      return [latestByStepId, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestStepLogsInRun() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async getRetryingScheduleLogs(nowMs: number): Promise<IAppLog[]> {
    try {
      const data: any[] = await AppLogModel.findAll({
        where: {
          logType: AppLogType.SCHEDULE,
          status: AgentScheduleStatus.RETRYING,
          nextRetryAt: { [Op.lte]: nowMs },
        },
        raw: false,
      });
      return data.map((item) => item.toJSON() as IAppLog);
    } catch (err: any) {
      logEveryWhere({
        message: `getRetryingScheduleLogs() error: ${err?.message}`,
      });
      return [];
    }
  }

  async getLatestScheduleStepLog(
    scheduleId: number,
    stepId: number,
  ): Promise<IAppLog | null> {
    try {
      const data = await AppLogModel.findOne({
        where: {
          logType: AppLogType.SCHEDULE,
          scheduleId,
          stepId,
          status: AgentScheduleStatus.SUCCESS,
        },
        order: [["createAt", "DESC"]],
        raw: false,
      });
      if (!data) {
        return null;
      }
      return (data as any).toJSON() as IAppLog;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestScheduleStepLog() error: ${err?.message}`,
      });
      return null;
    }
  }

  async getLatestLogsForSteps(
    stepIds: number[],
  ): Promise<Map<number, IAppLog>> {
    try {
      if (!stepIds.length) {
        return new Map();
      }
      const rows: any[] = await AppLogModel.findAll({
        where: {
          logType: AppLogType.SCHEDULE,
          stepId: { [Op.in]: stepIds },
          pipelineId: { [Op.not]: null },
        },
        order: [["createAt", "DESC"]],
        raw: false,
      });
      const result = new Map<number, IAppLog>();
      for (const row of rows) {
        const log = row.toJSON() as IAppLog;
        if (log.stepId != null && !result.has(log.stepId)) {
          result.set(log.stepId, log);
        }
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestLogsForSteps() error: ${err?.message}`,
      });
      return new Map();
    }
  }

  async getLatestWorkflowLogsByCampaign(
    listCampaignId: number[],
    listWorkflowId: number[],
  ): Promise<Map<string, IAppLog>> {
    try {
      if (!listCampaignId.length || !listWorkflowId.length) {
        return new Map();
      }
      const rows: any[] = await AppLogModel.findAll({
        where: {
          logType: AppLogType.SCHEDULE,
          action: StepType.WORKFLOW,
          campaignId: { [Op.in]: listCampaignId },
          workflowId: { [Op.in]: listWorkflowId },
        },
        order: [["createAt", "DESC"]],
        raw: false,
      });
      const result = new Map<string, IAppLog>();
      for (const row of rows) {
        const log = row.toJSON() as IAppLog;
        const key = `${log.campaignId}:${log.workflowId}`;
        if (!result.has(key)) {
          result.set(key, log);
        }
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestWorkflowLogsByCampaign() error: ${err?.message}`,
      });
      return new Map();
    }
  }

  // latest whole-run log per (campaign, pipeline) — key is `${campaignId}:${pipelineId}`.
  // One row spans one run, so its startedAt/finishedAt are that run's own window.
  async getLatestPipelineLogsByCampaign(
    listCampaignId: number[],
    listPipelineId: number[],
  ): Promise<Map<string, IAppLog>> {
    try {
      if (!listCampaignId.length || !listPipelineId.length) {
        return new Map();
      }
      const rows: any[] = await AppLogModel.findAll({
        where: {
          logType: AppLogType.SCHEDULE,
          action: PIPELINE_RUN_ACTION,
          campaignId: { [Op.in]: listCampaignId },
          pipelineId: { [Op.in]: listPipelineId },
        },
        order: [["createAt", "DESC"]],
        raw: false,
      });
      const result = new Map<string, IAppLog>();
      for (const row of rows) {
        const log = row.toJSON() as IAppLog;
        const key = `${log.campaignId}:${log.pipelineId}`;
        if (!result.has(key)) {
          result.set(key, log);
        }
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestPipelineLogsByCampaign() error: ${err?.message}`,
      });
      return new Map();
    }
  }

  async getLatestLogsForScheduleSteps(
    scheduleStepIds: number[],
  ): Promise<Map<number, IAppLog>> {
    try {
      if (!scheduleStepIds.length) {
        return new Map();
      }
      const rows: any[] = await AppLogModel.findAll({
        where: {
          logType: AppLogType.SCHEDULE,
          stepId: { [Op.in]: scheduleStepIds },
          pipelineId: { [Op.is]: null },
        },
        order: [["createAt", "DESC"]],
        raw: false,
      });
      const result = new Map<number, IAppLog>();
      for (const row of rows) {
        const log = row.toJSON() as IAppLog;
        if (log.stepId != null && !result.has(log.stepId)) {
          result.set(log.stepId, log);
        }
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestLogsForScheduleSteps() error: ${err?.message}`,
      });
      return new Map();
    }
  }

  // the most recent step log for each pipeline — "last run" for the Pipeline list, no run table needed
  async getLatestLogsForPipelines(
    pipelineIds: number[],
  ): Promise<Map<number, IAppLog>> {
    try {
      if (!pipelineIds.length) {
        return new Map();
      }
      const rows: any[] = await AppLogModel.findAll({
        where: {
          logType: AppLogType.SCHEDULE,
          pipelineId: { [Op.in]: pipelineIds },
        },
        order: [["startedAt", "DESC"]],
        raw: false,
      });
      const result = new Map<number, IAppLog>();
      for (const row of rows) {
        const log = row.toJSON() as IAppLog;
        if (log.pipelineId != null && !result.has(log.pipelineId)) {
          result.set(log.pipelineId, log);
        }
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestLogsForPipelines() error: ${err?.message}`,
      });
      return new Map();
    }
  }

  async getRecentLogsForSchedules(
    scheduleIds: number[],
    limitPerSchedule = 10,
  ): Promise<Map<number, IAppLog[]>> {
    try {
      if (!scheduleIds.length) {
        return new Map();
      }
      const result = new Map<number, IAppLog[]>();
      for (const scheduleId of scheduleIds) {
        const rows: any[] = await AppLogModel.findAll({
          where: { logType: AppLogType.SCHEDULE, scheduleId },
          order: [["createAt", "DESC"]],
          limit: limitPerSchedule,
          raw: false,
        });
        result.set(
          scheduleId,
          rows.map((item) => item.toJSON() as IAppLog).reverse(),
        );
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getRecentLogsForSchedules() error: ${err?.message}`,
      });
      return new Map();
    }
  }
}

const appLogDB = new AppLogDB();
export { appLogDB };
