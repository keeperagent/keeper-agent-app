import _ from "lodash";
import { Op } from "sequelize";
import {
  AgentScheduleStatus,
  AgentTaskExecutionStatus,
  AgentWorkOrigin,
  IAgentToolUse,
  IAgentUsage,
  StepType,
  ToolCallState,
  ToolCallStateStatus,
} from "@/electron/type";
import { TOOL_KEYS } from "@/electron/constant";
import { ChatRole } from "@/electron/chatGateway/types";
import { logEveryWhere } from "@/electron/service/util";
import {
  AgentProfileModel,
  AgentTaskExecutionModel,
  ChatHistoryModel,
  PipelineExecutionModel,
  PipelineExecutionStepModel,
  PipelineStepModel,
} from "./index";
import { parseAgentRuns } from "./pipelineExecution";

// the agent plans or asks with these tools, they are not real work
const LIST_PLANNING_TOOL: string[] = [
  TOOL_KEYS.WRITE_TODOS,
  TOOL_KEYS.REQUEST_APPROVAL,
  TOOL_KEYS.CONFIRM_APPROVAL,
  // run inside the web search tools, which are already counted
  "ExaSearchResults",
  "TavilySearchResults",
];
const LIST_FAILED_CHAT = ["error", "failed"];

type IToolCount = { toolName: string; total: number; failed: number };

// what one agent did: one run, or all its runs in one hour of a workflow run
export type IAgentWork = {
  origin: AgentWorkOrigin;
  agentId: number | null; // null: a Telegram chat, or the pipeline step was deleted
  time: number;
  total: number;
  failed: number;
  listTool: IToolCount[];
};

const countTool = (toolCalls?: string | null): IToolCount[] => {
  try {
    const listToolCall: ToolCallState[] = JSON.parse(toolCalls || "[]");
    return listToolCall
      .filter((toolCall) => toolCall.toolName) // Telegram saves only the names
      .map(({ toolName, state }) => ({
        toolName,
        total: 1,
        failed: Number(state === ToolCallStateStatus.ERROR),
      }));
  } catch {
    return [];
  }
};

const isRealWork = (origin: AgentWorkOrigin, toolName: string): boolean => {
  // in the chat and in tasks, the tools of the subagent are saved too
  const isDoubleCount =
    toolName === TOOL_KEYS.TASK &&
    [AgentWorkOrigin.CHAT, AgentWorkOrigin.TASK].includes(origin);
  return !isDoubleCount && !LIST_PLANNING_TOOL.includes(toolName);
};

// how often each agent used each tool, for each origin
export const getListToolUse = (listWork: IAgentWork[]): IAgentToolUse[] => {
  const mapToolUse: Record<string, IAgentToolUse> = {};
  listWork.forEach(({ origin, agentId, listTool }) => {
    if (!agentId) {
      return;
    }
    listTool.forEach(({ toolName, total, failed }) => {
      if (!isRealWork(origin, toolName)) {
        return;
      }
      const key = `${origin}-${agentId}-${toolName}`;
      const toolUse = mapToolUse[key];
      mapToolUse[key] = {
        origin,
        agentId,
        toolName,
        total: (toolUse?.total || 0) + total,
        failed: (toolUse?.failed || 0) + failed,
      };
    });
  });
  return Object.values(mapToolUse);
};

class AgentAnalyticsDB {
  // Everything the agents did since @fromTimestamp.
  getListWork = async (
    fromTimestamp: number,
    withTool: boolean,
  ): Promise<[IAgentWork[], Error | null]> => {
    try {
      const listWork = await Promise.all([
        this.getChatWork(fromTimestamp, withTool),
        this.getTaskWork(fromTimestamp, withTool),
        this.getPipelineWork(fromTimestamp, withTool),
        this.getWorkflowWork(fromTimestamp),
      ]);
      return [_.flatten(listWork), null];
    } catch (err: any) {
      logEveryWhere({ message: `getListWork() error: ${err?.message}` });
      return [[], err];
    }
  };

  // how many times each agent worked. A deleted agent is left out
  getListAgentUsage = async (
    listWork: IAgentWork[],
  ): Promise<[IAgentUsage[], Error | null]> => {
    try {
      const listAgent: any[] = await AgentProfileModel.findAll({
        attributes: ["id", "name"],
        raw: true,
      });
      const mapWork = _.groupBy(listWork, "agentId");
      const listUsage = listAgent.map(({ id, name }) => ({
        id,
        name,
        total: _.sumBy(mapWork[id], "total"),
        failed: _.sumBy(mapWork[id], "failed"),
      }));
      return [listUsage, null];
    } catch (err: any) {
      logEveryWhere({ message: `getListAgentUsage() error: ${err?.message}` });
      return [[], err];
    }
  };

  // the message of the user is the run, the answer has the tools and the error
  private getChatWork = async (
    fromTimestamp: number,
    withTool: boolean,
  ): Promise<IAgentWork[]> => {
    const listRow: any[] = await ChatHistoryModel.findAll({
      attributes: [
        "agentProfileId",
        "role",
        "runOutcome",
        "timestamp",
        ...(withTool ? ["toolCallSequence"] : []),
      ],
      where: {
        role: [ChatRole.HUMAN, ChatRole.AI],
        timestamp: { [Op.gte]: fromTimestamp },
      },
      raw: true,
    });

    return listRow.map((row) => ({
      origin: AgentWorkOrigin.CHAT,
      agentId: row.agentProfileId,
      time: row.timestamp,
      total: Number(row.role === ChatRole.HUMAN),
      failed: Number(LIST_FAILED_CHAT.includes(row.runOutcome)),
      listTool: countTool(row.toolCallSequence),
    }));
  };

  // a retry is a new run
  private getTaskWork = async (
    fromTimestamp: number,
    withTool: boolean,
  ): Promise<IAgentWork[]> => {
    const listRow: any[] = await AgentTaskExecutionModel.findAll({
      attributes: [
        "agentProfileId",
        "status",
        "startedAt",
        ...(withTool ? ["toolCalls"] : []),
      ],
      where: { startedAt: { [Op.gte]: fromTimestamp } },
      raw: true,
    });

    return listRow.map((row) => ({
      origin: AgentWorkOrigin.TASK,
      agentId: row.agentProfileId,
      time: row.startedAt,
      total: 1,
      failed: Number(row.status === AgentTaskExecutionStatus.FAILED),
      listTool: countTool(row.toolCalls),
    }));
  };

  private getPipelineWork = async (
    fromTimestamp: number,
    withTool: boolean,
  ): Promise<IAgentWork[]> => {
    const listRow: any[] = await PipelineExecutionStepModel.findAll({
      attributes: ["status", "startedAt", ...(withTool ? ["toolCalls"] : [])],
      where: {
        stepType: StepType.AGENT,
        status: { [Op.ne]: AgentScheduleStatus.SKIPPED },
        startedAt: { [Op.gte]: fromTimestamp },
      },
      include: [
        {
          model: PipelineStepModel,
          as: "pipelineStep",
          attributes: ["agentProfileId"],
          required: false,
        },
      ],
    });
    const mainAgent: any = await AgentProfileModel.findOne({
      attributes: ["id"],
      where: { isMainAgent: true },
      raw: true,
    });

    // a step without an agent is run by the main agent
    const getAgentId = (pipelineStep: any): number | null => {
      if (!pipelineStep) {
        return null;
      }
      return pipelineStep.agentProfileId || mainAgent?.id || null;
    };

    return listRow.map((row) => ({
      origin: AgentWorkOrigin.PIPELINE,
      agentId: getAgentId(row.pipelineStep),
      time: row.startedAt,
      total: 1,
      failed: Number(row.status === AgentScheduleStatus.ERROR),
      listTool: countTool(row.toolCalls),
    }));
  };

  // the "Run agent" nodes, already counted when they were saved
  private getWorkflowWork = async (
    fromTimestamp: number,
  ): Promise<IAgentWork[]> => {
    const listRow: any[] = await PipelineExecutionModel.findAll({
      attributes: ["agentRuns"],
      where: { agentRuns: { [Op.ne]: null } },
      raw: true,
    });

    return _.flatMap(listRow, (row) => parseAgentRuns(row.agentRuns))
      .filter(({ hourStart }) => hourStart >= fromTimestamp)
      .map(({ agentProfileId, hourStart, total, failed, listTool }) => ({
        origin: AgentWorkOrigin.WORKFLOW,
        agentId: agentProfileId,
        time: hourStart,
        total,
        failed,
        listTool,
      }));
  };
}

export const agentAnalyticsDB = new AgentAnalyticsDB();
