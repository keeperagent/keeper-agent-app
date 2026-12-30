import _ from "lodash";
import dayjs from "dayjs";
import { Op, literal } from "sequelize";
import {
  AgentScheduleStatus,
  IGetListResponse,
  IPipelineExecution,
  IFailingSchedule,
  IFailingStep,
  IPipelineExecutionStep,
  IPipelineRunStats,
  IRunDay,
  IRunSummary,
  IScheduleRunStats,
  IWorkflowAgentHistory,
  IWorkflowAgentRun,
  IWorkflowRunStats,
  PipelineExecutionTrigger,
  StepType,
  FailureType,
  IFailureItem,
  ToolCallStateStatus,
} from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import {
  CampaignModel,
  PipelineExecutionModel,
  PipelineExecutionStepModel,
  PipelineModel,
  PipelineStepModel,
  ScheduleModel,
  WorkflowModel,
} from "./index";

const SHORT_ERROR_LENGTH = 200;

const EXECUTION_INCLUDE = [
  {
    model: PipelineModel,
    as: "pipeline",
    attributes: ["id", "name"],
    required: false,
  },
  {
    model: WorkflowModel,
    as: "workflow",
    attributes: ["id", "name"],
    required: false,
  },
  {
    model: CampaignModel,
    as: "campaign",
    attributes: ["id", "name"],
    required: false,
  },
  {
    model: ScheduleModel,
    as: "schedule",
    attributes: ["id", "name"],
    required: false,
  },
];

const STEP_INCLUDE = [
  {
    model: PipelineStepModel,
    as: "pipelineStep",
    attributes: ["id", "order", "type", "workflowId", "agentProfileId"],
    required: false,
  },
  {
    model: WorkflowModel,
    as: "workflow",
    attributes: ["id", "name"],
    required: false,
  },
];

const formatPipelineExecution = (row: any): IPipelineExecution =>
  row.toJSON() as IPipelineExecution;

const formatPipelineExecutionStep = (row: any): IPipelineExecutionStep =>
  row.toJSON() as IPipelineExecutionStep;

const latestRowIds = (
  model: { getTableName: () => any },
  groupColumns: string[],
  filters: { [column: string]: number[] },
) => {
  const tableName = String(model.getTableName());
  const listCondition = Object.keys(filters).map((column) => {
    const listValue = filters[column].map((value) => Number(value) || 0);
    return `"${column}" IN (${listValue.join(",")})`;
  });
  const listGroup = groupColumns.map((column) => `"${column}"`).join(", ");
  return literal(
    `(SELECT MAX("id") FROM "${tableName}" WHERE ${listCondition.join(" AND ")} GROUP BY ${listGroup})`,
  );
};

type IAgentRunInput = {
  agentProfileId: number;
  startedAt: number;
  isFailed: boolean;
  listToolCall: { toolName: string; state: string }[];
};

export const parseAgentRuns = (
  agentRuns?: string | null,
): IWorkflowAgentRun[] => {
  try {
    return JSON.parse(agentRuns || "[]");
  } catch {
    return [];
  }
};

// adds one run to the counts of its agent and hour
const countAgentRun = (
  listAgentRun: IWorkflowAgentRun[],
  { agentProfileId, startedAt, isFailed, listToolCall }: IAgentRunInput,
): IWorkflowAgentRun[] => {
  const hourStart = dayjs(startedAt).startOf("hour").valueOf();
  const current: IWorkflowAgentRun = _.find(listAgentRun, {
    agentProfileId,
    hourStart,
  }) || {
    agentProfileId,
    hourStart,
    total: 0,
    failed: 0,
    listTool: [],
  };

  const mapTool = _.keyBy(current.listTool, "toolName");
  listToolCall.forEach(({ toolName, state }) => {
    const tool = mapTool[toolName] || { toolName, total: 0, failed: 0 };
    mapTool[toolName] = {
      toolName,
      total: tool.total + 1,
      failed: tool.failed + Number(state === ToolCallStateStatus.ERROR),
    };
  });

  return [
    ..._.without(listAgentRun, current),
    {
      ...current,
      total: current.total + 1,
      failed: current.failed + Number(isFailed),
      listTool: Object.values(mapTool),
    },
  ];
};

// the big text columns are only needed when one execution is opened
const LIGHT_STEP_ATTRIBUTES = { exclude: ["outputs", "toolCalls"] };

export type IListExecutionFilter = {
  page: number;
  pageSize: number;
  searchText?: string;
  status?: AgentScheduleStatus;
  pipelineId?: number;
  campaignId?: number;
  scheduleId?: number;
  triggerType?: PipelineExecutionTrigger;
  fromTime?: number;
  toTime?: number;
};

export type IDeleteExecutionFilter = {
  listPipelineId?: number[];
  listCampaignId?: number[];
  listScheduleId?: number[];
  listDirectWorkflowId?: number[];
};

const getDayStart = (daysAgo: number): number => {
  const today = new Date();
  return new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - daysAgo,
  ).getTime();
};

const countRunByDay = (
  listRun: { status: AgentScheduleStatus; startedAt: number }[],
): IRunDay[] => {
  const listDay = [6, 5, 4, 3, 2, 1, 0].map((daysAgo) => ({
    date: getDayStart(daysAgo),
    success: 0,
    failed: 0,
  }));
  listRun.forEach((run) => {
    const day = _.findLast(listDay, (item) => run.startedAt >= item.date);
    if (!day) {
      return;
    }
    if (run.status === AgentScheduleStatus.SUCCESS) {
      day.success += 1;
    } else {
      day.failed += 1;
    }
  });
  return listDay;
};

// failed and total runs per step or schedule, the worst one first
const countFailedRun = (
  listRow: any[],
  column: "pipelineStepId" | "scheduleId",
): { id: number; failed: number; total: number }[] => {
  const listCount = _.map(_.groupBy(listRow, column), (listRun, id) => ({
    id: Number(id),
    failed: _.filter(listRun, { status: AgentScheduleStatus.ERROR }).length,
    total: listRun.length,
  })).filter((count) => count.failed > 0);
  // same number of failures: 2 of 2 runs is worse than 2 of 9
  return _.orderBy(
    listCount,
    ["failed", (count) => count.failed / count.total],
    ["desc", "desc"],
  );
};

class PipelineExecutionDB {
  createExecution = async (
    data: Partial<IPipelineExecution>,
  ): Promise<[IPipelineExecution | null, Error | null]> => {
    try {
      const now = Date.now();
      const record = await PipelineExecutionModel.create({
        ..._.omit(data, [
          "id",
          "listStep",
          "pipeline",
          "workflow",
          "campaign",
          "schedule",
        ]),
        createAt: now,
        updateAt: now,
      } as any);
      return [formatPipelineExecution(record), null];
    } catch (err: any) {
      logEveryWhere({ message: `createExecution() error: ${err?.message}` });
      return [null, err];
    }
  };

  updateExecution = async (
    id: number,
    data: Partial<IPipelineExecution>,
  ): Promise<[IPipelineExecution | null, Error | null]> => {
    try {
      await PipelineExecutionModel.update(
        {
          ..._.omit(data, [
            "id",
            "listStep",
            "pipeline",
            "workflow",
            "campaign",
            "schedule",
          ]),
          updateAt: Date.now(),
        } as any,
        { where: { id } },
      );
      const record = await PipelineExecutionModel.findOne({
        where: { id },
        raw: false,
      });
      return [record ? formatPipelineExecution(record) : null, null];
    } catch (err: any) {
      logEveryWhere({ message: `updateExecution() error: ${err?.message}` });
      return [null, err];
    }
  };

  createStep = async (
    data: Partial<IPipelineExecutionStep>,
  ): Promise<[IPipelineExecutionStep | null, Error | null]> => {
    try {
      const now = Date.now();
      const record = await PipelineExecutionStepModel.create({
        ..._.omit(data, [
          "id",
          "pipelineExecution",
          "pipelineStep",
          "workflow",
        ]),
        createAt: now,
        updateAt: now,
      } as any);
      return [formatPipelineExecutionStep(record), null];
    } catch (err: any) {
      logEveryWhere({ message: `createStep() error: ${err?.message}` });
      return [null, err];
    }
  };

  updateStep = async (
    id: number,
    data: Partial<IPipelineExecutionStep>,
  ): Promise<[IPipelineExecutionStep | null, Error | null]> => {
    try {
      await PipelineExecutionStepModel.update(
        {
          ..._.omit(data, [
            "id",
            "pipelineExecution",
            "pipelineStep",
            "workflow",
          ]),
          updateAt: Date.now(),
        } as any,
        { where: { id } },
      );
      const record = await PipelineExecutionStepModel.findOne({
        where: { id },
        raw: false,
      });
      return [record ? formatPipelineExecutionStep(record) : null, null];
    } catch (err: any) {
      logEveryWhere({ message: `updateStep() error: ${err?.message}` });
      return [null, err];
    }
  };

  // one execution with its steps, oldest step first
  getOneExecution = async (
    id: number,
  ): Promise<[IPipelineExecution | null, Error | null]> => {
    try {
      const record = await PipelineExecutionModel.findOne({
        where: { id },
        include: [
          ...EXECUTION_INCLUDE,
          {
            model: PipelineExecutionStepModel,
            as: "listStep",
            required: false,
            include: STEP_INCLUDE,
          },
        ],
        order: [
          [{ model: PipelineExecutionStepModel, as: "listStep" }, "id", "ASC"],
        ],
        raw: false,
      });
      if (!record) {
        return [null, null];
      }
      return [formatPipelineExecution(record), null];
    } catch (err: any) {
      logEveryWhere({ message: `getOneExecution() error: ${err?.message}` });
      return [null, err];
    }
  };

  getListExecution = async (
    filter: IListExecutionFilter,
  ): Promise<[IGetListResponse<IPipelineExecution> | null, Error | null]> => {
    try {
      const {
        page,
        pageSize,
        searchText,
        status,
        pipelineId,
        campaignId,
        scheduleId,
        triggerType,
        fromTime,
        toTime,
      } = filter;

      const listCondition: any[] = [];
      if (status) {
        listCondition.push({ status });
      }
      if (pipelineId) {
        listCondition.push({ pipelineId });
      }
      if (campaignId) {
        listCondition.push({ campaignId });
      }
      if (scheduleId) {
        listCondition.push({ scheduleId });
      }
      if (triggerType) {
        listCondition.push({ triggerType });
      }
      if (fromTime) {
        listCondition.push({ createAt: { [Op.gte]: fromTime } });
      }
      if (toTime) {
        listCondition.push({ createAt: { [Op.lte]: toTime } });
      }
      if (searchText) {
        const like = { [Op.like]: `%${searchText}%` };
        listCondition.push({
          [Op.or]: [
            { errorMessage: like },
            { skipReason: like },
            { "$pipeline.name$": like },
            { "$workflow.name$": like },
            { "$campaign.name$": like },
            { "$schedule.name$": like },
          ],
        });
      }
      const where = listCondition.length > 0 ? { [Op.and]: listCondition } : {};

      const [totalData, listData]: any = await Promise.all([
        PipelineExecutionModel.count({
          where,
          include: EXECUTION_INCLUDE,
          distinct: true,
        }),
        PipelineExecutionModel.findAll({
          where,
          include: EXECUTION_INCLUDE,
          order: [["createAt", "DESC"]],
          limit: pageSize,
          offset: (page - 1) * pageSize,
          raw: false,
        }),
      ]);

      const totalPage = Math.ceil(totalData / pageSize);
      const data = listData.map((item: any) => formatPipelineExecution(item));
      return [{ data, totalData, page, pageSize, totalPage }, null];
    } catch (err: any) {
      logEveryWhere({ message: `getListExecution() error: ${err?.message}` });
      return [null, err];
    }
  };

  // the latest run of each pipeline step — "last run" shown on a step in the Pipeline list
  getLatestStepByPipelineStepIds = async (
    listPipelineStepId: number[],
  ): Promise<Map<number, IPipelineExecutionStep>> => {
    try {
      if (!listPipelineStepId.length) {
        return new Map();
      }
      const listRow: any[] = await PipelineExecutionStepModel.findAll({
        where: {
          id: {
            [Op.in]: latestRowIds(
              PipelineExecutionStepModel,
              ["pipelineStepId"],
              { pipelineStepId: listPipelineStepId },
            ),
          },
        },
        attributes: LIGHT_STEP_ATTRIBUTES,
        raw: false,
      });
      const result = new Map<number, IPipelineExecutionStep>();
      for (const row of listRow) {
        const step = formatPipelineExecutionStep(row);
        if (step.pipelineStepId != null && !result.has(step.pipelineStepId)) {
          result.set(step.pipelineStepId, step);
        }
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestStepByPipelineStepIds() error: ${err?.message}`,
      });
      return new Map();
    }
  };

  // the latest execution (pipeline or direct workflow) of each schedule step
  getLatestExecutionByScheduleStepIds = async (
    listScheduleStepId: number[],
  ): Promise<Map<number, IPipelineExecution>> => {
    try {
      if (!listScheduleStepId.length) {
        return new Map();
      }
      const listRow: any[] = await PipelineExecutionModel.findAll({
        where: {
          id: {
            [Op.in]: latestRowIds(PipelineExecutionModel, ["scheduleStepId"], {
              scheduleStepId: listScheduleStepId,
            }),
          },
        },
        raw: false,
      });
      const result = new Map<number, IPipelineExecution>();
      for (const row of listRow) {
        const execution = formatPipelineExecution(row);
        if (
          execution.scheduleStepId != null &&
          !result.has(execution.scheduleStepId)
        ) {
          result.set(execution.scheduleStepId, execution);
        }
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestExecutionByScheduleStepIds() error: ${err?.message}`,
      });
      return new Map();
    }
  };

  // the last N executions of each schedule or pipeline, oldest first
  private getRecentExecutions = async (
    column: "scheduleId" | "pipelineId",
    listId: number[],
    limit: number,
  ): Promise<Map<number, IPipelineExecution[]>> => {
    try {
      const result = new Map<number, IPipelineExecution[]>();
      for (const id of listId) {
        const listRow: any[] = await PipelineExecutionModel.findAll({
          where: { [column]: id },
          order: [["createAt", "DESC"]],
          limit,
          raw: false,
        });
        result.set(
          id,
          listRow.map((row) => formatPipelineExecution(row)).reverse(),
        );
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getRecentExecutions() error: ${err?.message}`,
      });
      return new Map();
    }
  };

  getRecentExecutionsBySchedule = (listScheduleId: number[], limit = 10) =>
    this.getRecentExecutions("scheduleId", listScheduleId, limit);

  // runs of all schedules between two times, one row per step, oldest first
  getListOfSchedule = async (
    startTime: number,
    endTime: number,
  ): Promise<[IPipelineExecution[], Error | null]> => {
    try {
      const listRow: any[] = await PipelineExecutionModel.findAll({
        where: {
          scheduleId: { [Op.ne]: null },
          createAt: { [Op.gte]: startTime, [Op.lt]: endTime },
        },
        attributes: [
          "scheduleId",
          "scheduleStepId",
          "status",
          "startedAt",
          "finishedAt",
          "skipReason",
          // the calendar only needs the start of a long error
          [
            literal(`SUBSTR(errorMessage, 1, ${SHORT_ERROR_LENGTH})`),
            "errorMessage",
          ],
        ],
        order: [
          ["createAt", "ASC"],
          ["id", "ASC"],
        ],
        raw: true,
      });
      return [listRow, null];
    } catch (err: any) {
      logEveryWhere({ message: `getListOfSchedule() error: ${err?.message}` });
      return [[], err];
    }
  };

  getRecentExecutionsByPipeline = (listPipelineId: number[], limit = 10) =>
    this.getRecentExecutions("pipelineId", listPipelineId, limit);

  // latest run of each schedule or pipeline, read with 1 query for all of them
  getLatestExecution = async (
    column: "scheduleId" | "pipelineId",
    listId: number[],
  ): Promise<Map<number, IRunSummary>> => {
    try {
      if (!listId.length) {
        return new Map();
      }
      const listRow: any[] = await PipelineExecutionModel.findAll({
        where: {
          id: {
            [Op.in]: latestRowIds(PipelineExecutionModel, [column], {
              [column]: listId,
            }),
          },
        },
        raw: true,
      });
      return new Map(listRow.map((row) => [row[column], row]));
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestExecution() error: ${err?.message}`,
      });
      return new Map();
    }
  };

  // latest runs of workflows, newest first. A workflow runs as a pipeline step or by itself
  private findLatestWorkflowRuns = async (
    groupColumns: string[],
    filters: { [column: string]: number[] },
  ): Promise<(IPipelineExecutionStep & IPipelineExecution)[]> => {
    const [listStepRow, listDirectRow]: any[][] = await Promise.all([
      PipelineExecutionStepModel.findAll({
        where: {
          stepType: StepType.WORKFLOW,
          id: {
            [Op.in]: latestRowIds(
              PipelineExecutionStepModel,
              groupColumns,
              filters,
            ),
          },
        },
        attributes: LIGHT_STEP_ATTRIBUTES,
        raw: false,
      }),
      PipelineExecutionModel.findAll({
        where: {
          pipelineId: { [Op.is]: null },
          id: {
            [Op.in]: latestRowIds(
              PipelineExecutionModel,
              groupColumns,
              filters,
            ),
          },
        },
        raw: false,
      }),
    ]);
    const listRun = [...listStepRow, ...listDirectRow].map(
      (row) => row.toJSON() as IPipelineExecutionStep & IPipelineExecution,
    );
    return _.orderBy(listRun, ["startedAt"], ["desc"]);
  };

  // latest run of a workflow on a campaign — key is `${campaignId}:${workflowId}`
  getLatestWorkflowRunByCampaign = async (
    listCampaignId: number[],
    listWorkflowId: number[],
  ): Promise<Map<string, IRunSummary>> => {
    try {
      if (!listCampaignId.length || !listWorkflowId.length) {
        return new Map();
      }
      const listRun = await this.findLatestWorkflowRuns(
        ["campaignId", "workflowId"],
        { campaignId: listCampaignId, workflowId: listWorkflowId },
      );
      const result = new Map<string, IRunSummary>();
      for (const run of listRun) {
        const key = `${run.campaignId}:${run.workflowId}`;
        if (!result.has(key)) {
          result.set(key, run);
        }
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestWorkflowRunByCampaign() error: ${err?.message}`,
      });
      return new Map();
    }
  };

  // latest run of a workflow, with any campaign or without one — key is workflowId
  getLatestWorkflowRun = async (
    listWorkflowId: number[],
  ): Promise<Map<number, IRunSummary>> => {
    try {
      if (!listWorkflowId.length) {
        return new Map();
      }
      const listRun = await this.findLatestWorkflowRuns(["workflowId"], {
        workflowId: listWorkflowId,
      });
      const result = new Map<number, IRunSummary>();
      for (const run of listRun) {
        if (!result.has(run.workflowId!)) {
          result.set(run.workflowId!, run);
        }
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestWorkflowRun() error: ${err?.message}`,
      });
      return new Map();
    }
  };

  // latest execution of a pipeline on a campaign — key is `${campaignId}:${pipelineId}`
  getLatestExecutionByCampaign = async (
    listCampaignId: number[],
    listPipelineId: number[],
  ): Promise<Map<string, IPipelineExecution>> => {
    try {
      if (!listCampaignId.length || !listPipelineId.length) {
        return new Map();
      }
      const listRow: any[] = await PipelineExecutionModel.findAll({
        where: {
          id: {
            [Op.in]: latestRowIds(
              PipelineExecutionModel,
              ["campaignId", "pipelineId"],
              { campaignId: listCampaignId, pipelineId: listPipelineId },
            ),
          },
        },
        raw: false,
      });
      const result = new Map<string, IPipelineExecution>();
      for (const row of listRow) {
        const execution = formatPipelineExecution(row);
        const key = `${execution.campaignId}:${execution.pipelineId}`;
        if (!result.has(key)) {
          result.set(key, execution);
        }
      }
      return result;
    } catch (err: any) {
      logEveryWhere({
        message: `getLatestExecutionByCampaign() error: ${err?.message}`,
      });
      return new Map();
    }
  };

  // agent steps this agent ran inside pipelines, newest first. `beforeCreateAt` is the cursor.
  getListAgentStepHistory = async (
    agentProfileId: number,
    limit: number,
    beforeCreateAt?: number,
  ): Promise<IPipelineExecutionStep[]> => {
    try {
      const listPipelineStep: any[] = await PipelineStepModel.findAll({
        where: { agentProfileId },
        attributes: ["id"],
        raw: true,
      });
      const listPipelineStepId = listPipelineStep.map((step) => step.id);
      if (listPipelineStepId.length === 0) {
        return [];
      }

      const where: any = {
        stepType: StepType.AGENT,
        pipelineStepId: { [Op.in]: listPipelineStepId },
      };
      if (beforeCreateAt) {
        where.createAt = { [Op.lt]: beforeCreateAt };
      }
      const listRow: any[] = await PipelineExecutionStepModel.findAll({
        where,
        include: [
          ...STEP_INCLUDE,
          {
            model: PipelineExecutionModel,
            as: "pipelineExecution",
            required: false,
            include: EXECUTION_INCLUDE,
          },
        ],
        order: [
          ["createAt", "DESC"],
          ["id", "DESC"],
        ],
        limit,
        raw: false,
      });
      return listRow.map((row) => formatPipelineExecutionStep(row));
    } catch (err: any) {
      logEveryWhere({
        message: `getListAgentStepHistory() error: ${err?.message}`,
      });
      return [];
    }
  };

  // the last change of agentRuns, the next one waits for it
  private lastAgentRunChange: Promise<void> = Promise.resolve();

  /**
   * Counts one "Run agent" node on its workflow run. One change after another:
   * two profiles that end together would both read 19 and both write 20.
   */
  addAgentRun = (id: number, input: IAgentRunInput): Promise<void> => {
    this.lastAgentRunChange = this.lastAgentRunChange.then(async () => {
      try {
        const row: any = await PipelineExecutionModel.findOne({
          where: { id },
          attributes: ["agentRuns"],
          raw: true,
        });
        const listAgentRun = countAgentRun(
          parseAgentRuns(row?.agentRuns),
          input,
        );
        await PipelineExecutionModel.update(
          { agentRuns: JSON.stringify(listAgentRun) },
          { where: { id } },
        );
      } catch (err: any) {
        logEveryWhere({ message: `addAgentRun() error: ${err?.message}` });
      }
    });
    return this.lastAgentRunChange;
  };

  // workflow runs that used this agent, newest first. `beforeCreateAt` is the cursor.
  getListWorkflowAgentHistory = async (
    agentProfileId: number,
    limit: number,
    beforeCreateAt?: number,
  ): Promise<IWorkflowAgentHistory[]> => {
    try {
      // the "," at the end: agent 2 must not find agent 20
      const where: any = {
        agentRuns: { [Op.like]: `%"agentProfileId":${agentProfileId},%` },
      };
      if (beforeCreateAt) {
        where.createAt = { [Op.lt]: beforeCreateAt };
      }
      const listRow: any[] = await PipelineExecutionModel.findAll({
        where,
        include: EXECUTION_INCLUDE,
        order: [
          ["createAt", "DESC"],
          ["id", "DESC"],
        ],
        limit,
      });

      return listRow.map((row) => {
        const listAgentRun = _.filter(parseAgentRuns(row.agentRuns), {
          agentProfileId,
        });
        return {
          execution: formatPipelineExecution(row),
          total: _.sumBy(listAgentRun, "total"),
          failed: _.sumBy(listAgentRun, "failed"),
        };
      });
    } catch (err: any) {
      logEveryWhere({
        message: `getListWorkflowAgentHistory() error: ${err?.message}`,
      });
      return [];
    }
  };

  // the app closed while these were running: they will never finish
  recoverOnStartup = async (): Promise<void> => {
    try {
      const now = Date.now();
      const patch = {
        status: AgentScheduleStatus.INTERRUPTED,
        errorMessage: "App restarted while running",
        finishedAt: now,
        updateAt: now,
      } as any;
      const where = { status: AgentScheduleStatus.RUNNING };
      await PipelineExecutionModel.update(patch, { where });
      await PipelineExecutionStepModel.update(patch, { where });
    } catch (err: any) {
      logEveryWhere({ message: `recoverOnStartup() error: ${err?.message}` });
    }
  };

  private findFailingStep = async (
    fromTime: number,
  ): Promise<IFailingStep | null> => {
    const listRow: any[] = await PipelineExecutionStepModel.findAll({
      where: {
        pipelineStepId: { [Op.ne]: null },
        status: {
          [Op.in]: [AgentScheduleStatus.SUCCESS, AgentScheduleStatus.ERROR],
        },
        startedAt: { [Op.gte]: fromTime },
      },
      attributes: ["pipelineStepId", "status"],
      raw: true,
    });

    const listWorst = countFailedRun(listRow, "pipelineStepId");
    const listStep: any[] = await PipelineStepModel.findAll({
      where: { id: { [Op.in]: listWorst.map((count) => count.id) } },
      attributes: ["id", "pipelineId", "workflowId", "prompt"],
      raw: true,
    });

    const worst = listWorst.find((count) => _.some(listStep, { id: count.id }));
    const step = _.find(listStep, { id: worst?.id });
    if (!worst || !step) {
      return null;
    }

    const [pipeline, workflow]: any[] = await Promise.all([
      PipelineModel.findByPk(step.pipelineId, {
        attributes: ["id", "name"],
        raw: true,
      }),
      step.workflowId
        ? WorkflowModel.findByPk(step.workflowId, {
            attributes: ["id", "name"],
            raw: true,
          })
        : null,
    ]);

    return {
      pipelineId: step.pipelineId,
      pipelineName: pipeline?.name || "",
      stepName: workflow?.name || step.prompt || "",
      failed: worst.failed,
      total: worst.total,
    };
  };

  getPipelineRunStats = async (): Promise<
    [IPipelineRunStats | null, Error | null]
  > => {
    try {
      const fromTime = getDayStart(6);
      const [listExecution, failingStep]: [any[], IFailingStep | null] =
        await Promise.all([
          PipelineExecutionModel.findAll({
            where: {
              pipelineId: { [Op.ne]: null },
              status: {
                [Op.in]: [
                  AgentScheduleStatus.SUCCESS,
                  AgentScheduleStatus.ERROR,
                ],
              },
              startedAt: { [Op.gte]: fromTime },
            },
            attributes: ["status", "startedAt"],
            raw: true,
          }),
          this.findFailingStep(fromTime),
        ]);

      return [{ listDay: countRunByDay(listExecution), failingStep }, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getPipelineRunStats() error: ${err?.message}`,
      });
      return [null, err];
    }
  };

  private findFailingSchedule = async (
    listRow: any[],
  ): Promise<IFailingSchedule | null> => {
    const listWorst = countFailedRun(listRow, "scheduleId");
    const listSchedule: any[] = await ScheduleModel.findAll({
      where: { id: { [Op.in]: listWorst.map((count) => count.id) } },
      attributes: ["id", "name"],
      raw: true,
    });
    const worst = listWorst.find((count) =>
      _.some(listSchedule, { id: count.id }),
    );
    if (!worst) {
      return null;
    }

    return {
      scheduleId: worst.id,
      scheduleName: _.find(listSchedule, { id: worst.id })?.name || "",
      failed: worst.failed,
      total: worst.total,
    };
  };

  getScheduleRunStats = async (): Promise<
    [IScheduleRunStats | null, Error | null]
  > => {
    try {
      const listRow: any[] = await PipelineExecutionModel.findAll({
        where: {
          scheduleId: { [Op.ne]: null },
          status: {
            [Op.in]: [AgentScheduleStatus.SUCCESS, AgentScheduleStatus.ERROR],
          },
          startedAt: { [Op.gte]: getDayStart(6) },
        },
        attributes: ["scheduleId", "status", "startedAt"],
        raw: true,
      });
      const failingSchedule = await this.findFailingSchedule(listRow);

      return [{ listDay: countRunByDay(listRow), failingSchedule }, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getScheduleRunStats() error: ${err?.message}`,
      });
      return [null, err];
    }
  };

  getRunningPipelineExecutions = async (): Promise<
    [IPipelineExecution[], Error | null]
  > => {
    try {
      const listRow: any[] = await PipelineExecutionModel.findAll({
        where: {
          pipelineId: { [Op.ne]: null },
          status: AgentScheduleStatus.RUNNING,
        },
        include: [
          {
            model: PipelineModel,
            as: "pipeline",
            attributes: ["id", "name"],
            required: true,
          },
        ],
        order: [["startedAt", "ASC"]],
        raw: false,
      });

      return [listRow.map((row) => formatPipelineExecution(row)), null];
    } catch (err: any) {
      logEveryWhere({
        message: `getRunningPipelineExecutions() error: ${err?.message}`,
      });
      return [[], err];
    }
  };

  getDashboardRunStats = async (): Promise<
    [
      {
        listDay: IRunDay[];
        pipelineRunCount: number;
        listFailed: IFailureItem[];
      } | null,
      Error | null,
    ]
  > => {
    try {
      const listRow: any[] = await PipelineExecutionModel.findAll({
        where: {
          status: {
            [Op.in]: [AgentScheduleStatus.SUCCESS, AgentScheduleStatus.ERROR],
          },
          startedAt: { [Op.gte]: getDayStart(6) },
        },
        attributes: [
          "id",
          "pipelineId",
          "workflowId",
          "campaignId",
          "status",
          "startedAt",
        ],
        order: [["startedAt", "DESC"]],
        raw: true,
      });
      const listNewest = _.uniqBy(
        listRow,
        (row) => `${row.pipelineId}:${row.workflowId}:${row.campaignId}`,
      );
      const listFailedId = _.map(
        _.filter(listNewest, { status: AgentScheduleStatus.ERROR }),
        "id",
      );

      const listFailedRow: any[] = await PipelineExecutionModel.findAll({
        where: { id: { [Op.in]: listFailedId } },
        include: EXECUTION_INCLUDE,
        raw: false,
      });
      const listFailed: IFailureItem[] = listFailedRow
        .map((row) => formatPipelineExecution(row))
        .filter((execution) => execution.pipeline || execution.workflow)
        .map((execution) => ({
          type: execution.pipeline
            ? FailureType.PIPELINE_FAILED
            : FailureType.WORKFLOW_FAILED,
          id: execution.id!,
          name: execution.pipeline?.name || execution.workflow?.name || "",
          campaignName: execution.campaign?.name,
          errorMessage: execution.errorMessage,
          time: execution.finishedAt || execution.startedAt,
        }));

      return [
        {
          listDay: countRunByDay(listRow),
          pipelineRunCount: _.filter(listRow, "pipelineId").length,
          listFailed,
        },
        null,
      ];
    } catch (err: any) {
      logEveryWhere({
        message: `getDashboardRunStats() error: ${err?.message}`,
      });
      return [null, err];
    }
  };

  getWorkflowRunStats = async (): Promise<
    [IWorkflowRunStats | null, Error | null]
  > => {
    try {
      const condition = {
        workflowId: { [Op.ne]: null },
        status: {
          [Op.in]: [AgentScheduleStatus.SUCCESS, AgentScheduleStatus.ERROR],
        },
        startedAt: { [Op.gte]: getDayStart(6) },
      };
      const attributes = [
        "status",
        "startedAt",
        "profileTotal",
        "profileSuccess",
      ];
      const listExecution: any[] = await PipelineExecutionModel.findAll({
        where: { ...condition, pipelineId: { [Op.is]: null } },
        attributes,
        raw: true,
      });
      const listStep: any[] = await PipelineExecutionStepModel.findAll({
        where: condition,
        attributes,
        raw: true,
      });

      const listRow = [...listExecution, ...listStep];
      let profileTotal = 0;
      let profileSuccess = 0;

      listRow.forEach((row) => {
        profileTotal += row.profileTotal || 0;
        profileSuccess += row.profileSuccess || 0;
      });

      return [
        {
          listDay: countRunByDay(listRow),
          profileTotal,
          profileSuccess,
        },
        null,
      ];
    } catch (err: any) {
      logEveryWhere({
        message: `getWorkflowRunStats() error: ${err?.message}`,
      });
      return [null, err];
    }
  };

  // which campaign ran when, since minTimestamp. Skipped runs do not count
  getListCampaignRun = async (
    minTimestamp: number,
  ): Promise<[{ campaignId: number; startedAt: number }[], Error | null]> => {
    try {
      const query = {
        where: {
          campaignId: { [Op.ne]: null },
          status: { [Op.ne]: AgentScheduleStatus.SKIPPED },
          startedAt: { [Op.gte]: minTimestamp },
        },
        attributes: ["campaignId", "startedAt"],
        raw: true,
      };
      const [listExecution, listStep]: any[][] = await Promise.all([
        PipelineExecutionModel.findAll(query),
        PipelineExecutionStepModel.findAll(query),
      ]);
      return [[...listExecution, ...listStep], null];
    } catch (err: any) {
      logEveryWhere({
        message: `getListCampaignRun() error: ${err?.message}`,
      });
      return [[], err];
    }
  };

  deleteOlderThan = async (minTimestamp: number): Promise<boolean> => {
    try {
      // a running execution is still being written, never delete it
      const listRow: any[] = await PipelineExecutionModel.findAll({
        where: {
          createAt: { [Op.lt]: minTimestamp },
          status: { [Op.ne]: AgentScheduleStatus.RUNNING },
        },
        attributes: ["id"],
        raw: true,
      });
      await this.deleteByIds(listRow.map((row) => row.id));
      return true;
    } catch (err: any) {
      logEveryWhere({ message: `deleteOlderThan() error: ${err?.message}` });
      return false;
    }
  };

  // manual delete from History: skips executions that are still running
  deleteFinishedByIds = async (listId: number[]): Promise<number> => {
    if (listId.length === 0) {
      return 0;
    }
    const listRow: any[] = await PipelineExecutionModel.findAll({
      where: {
        id: { [Op.in]: listId },
        status: { [Op.ne]: AgentScheduleStatus.RUNNING },
      },
      attributes: ["id"],
      raw: true,
    });
    return this.deleteByIds(listRow.map((row) => row.id));
  };

  deleteByIds = async (listId: number[]): Promise<number> => {
    if (listId.length === 0) {
      return 0;
    }
    let count = 0;
    for (const listChunk of _.chunk(listId, 500)) {
      await PipelineExecutionStepModel.destroy({
        where: { pipelineExecutionId: { [Op.in]: listChunk } },
      });
      count += await PipelineExecutionModel.destroy({
        where: { id: { [Op.in]: listChunk } },
      });
    }
    return count;
  };

  // used when the thing an execution belongs to is deleted
  deleteBy = async (filter: IDeleteExecutionFilter): Promise<void> => {
    try {
      const listOr: any[] = [];
      if (filter.listPipelineId?.length) {
        listOr.push({ pipelineId: { [Op.in]: filter.listPipelineId } });
      }
      if (filter.listCampaignId?.length) {
        listOr.push({ campaignId: { [Op.in]: filter.listCampaignId } });
      }
      if (filter.listScheduleId?.length) {
        listOr.push({ scheduleId: { [Op.in]: filter.listScheduleId } });
      }
      if (filter.listDirectWorkflowId?.length) {
        listOr.push({
          pipelineId: { [Op.is]: null },
          workflowId: { [Op.in]: filter.listDirectWorkflowId },
        });
      }
      if (listOr.length === 0) {
        return;
      }
      const listRow: any[] = await PipelineExecutionModel.findAll({
        where: { [Op.or]: listOr },
        attributes: ["id"],
        raw: true,
      });
      await this.deleteByIds(listRow.map((row) => row.id));
    } catch (err: any) {
      logEveryWhere({ message: `deleteBy() error: ${err?.message}` });
    }
  };
}

const pipelineExecutionDB = new PipelineExecutionDB();
export { pipelineExecutionDB };
