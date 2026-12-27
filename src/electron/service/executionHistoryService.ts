import { redactSecrets } from "@/electron/service/secretGuard";
import { MESSAGE } from "@/electron/constant";
import { sendToRenderer } from "@/electron/main";
import { logEveryWhere } from "@/electron/service/util";
import { pipelineExecutionDB } from "@/electron/database/pipelineExecution";
import {
  AgentScheduleStatus,
  PipelineExecutionTrigger,
  StepType,
  type IPipelineExecution,
  type IPipelineExecutionStep,
  type IWorkflowOutputs,
} from "@/electron/type";

export const MAX_RESULT_LENGTH = 16_000;
export const MAX_ERROR_LENGTH = 8_000;
const MAX_OUTPUTS_LENGTH = 16_000;
const MAX_TOOL_CALL_FIELD_LENGTH = 8_000;
const MAX_TOOL_CALLS_LENGTH = 64_000;

type ITruncated = { text: string; isTruncated: boolean };

export const toSafeText = (text: string, maxLength: number): ITruncated => {
  const { text: safeText } = redactSecrets(text);
  if (safeText.length <= maxLength) {
    return { text: safeText, isTruncated: false };
  }
  return { text: safeText.slice(0, maxLength), isTruncated: true };
};

type IToolCallEntry = {
  runId: string;
  toolName: string;
  input: Record<string, unknown>;
  result?: string;
  state: "running" | "done" | "error";
};

const truncateToolCall = (
  toolCall: IToolCallEntry,
): { toolCall: IToolCallEntry; isTruncated: boolean } => {
  let isTruncated = false;
  let input = toolCall.input;
  const inputText = JSON.stringify(toolCall.input || {});
  if (inputText.length > MAX_TOOL_CALL_FIELD_LENGTH) {
    isTruncated = true;
    input = { truncated: inputText.slice(0, MAX_TOOL_CALL_FIELD_LENGTH) };
  }
  let result = toolCall.result;
  if (result && result.length > MAX_TOOL_CALL_FIELD_LENGTH) {
    isTruncated = true;
    result = result.slice(0, MAX_TOOL_CALL_FIELD_LENGTH);
  }
  return { toolCall: { ...toolCall, input, result }, isTruncated };
};

export const serializeToolCalls = (
  listToolCall: IToolCallEntry[],
): ITruncated | null => {
  if (listToolCall.length === 0) {
    return null;
  }
  let isTruncated = false;
  const listKept: IToolCallEntry[] = [];
  let totalLength = 0;
  for (const rawToolCall of listToolCall) {
    const cut = truncateToolCall(rawToolCall);
    const length = JSON.stringify(cut.toolCall).length;
    if (totalLength + length > MAX_TOOL_CALLS_LENGTH) {
      isTruncated = true;
      break;
    }
    totalLength += length;
    isTruncated = isTruncated || cut.isTruncated;
    listKept.push(cut.toolCall);
  }
  const safe = toSafeText(JSON.stringify(listKept), Number.MAX_SAFE_INTEGER);
  return { text: safe.text, isTruncated };
};

const serializeOutputs = (outputs: IWorkflowOutputs): ITruncated => {
  const listProfileId = Object.keys(outputs.profileValues || {});
  const build = (count: number): string => {
    const profileValues: IWorkflowOutputs["profileValues"] = {};
    listProfileId.slice(0, count).forEach((profileId) => {
      profileValues[profileId] = outputs.profileValues[profileId];
    });
    return JSON.stringify({ configs: outputs.configs, profileValues });
  };

  let count = listProfileId.length;
  let text = build(count);
  let isTruncated = false;
  while (text.length > MAX_OUTPUTS_LENGTH && count > 0) {
    isTruncated = true;
    count = Math.floor(count / 2);
    text = build(count);
  }
  const safe = toSafeText(text, Number.MAX_SAFE_INTEGER);
  return { text: safe.text, isTruncated };
};

export type IStartExecutionInput = {
  pipelineId?: number;
  workflowId?: number;
  campaignId?: number;
  triggerType: PipelineExecutionTrigger;
  scheduleId?: number;
  scheduleStepId?: number;
};

export type IStartStepInput = {
  pipelineStepId?: number;
  stepType: StepType;
  workflowId?: number;
  campaignId?: number;
};

export type IFinishStepInput = {
  status: AgentScheduleStatus;
  result?: string;
  errorMessage?: string;
  outputs?: IWorkflowOutputs | null;
  profileTotal?: number;
  profileSuccess?: number;
  profileFailed?: number;
  toolCalls?: IToolCallEntry[];
};

export type IFinishExecutionInput = {
  // the user pressed Stop
  isCancelled?: boolean;
  errorMessage?: string;
  profileTotal?: number;
  profileSuccess?: number;
};

class ExecutionHistoryService {
  private notify = (pipelineExecutionId?: number | null): void => {
    if (!pipelineExecutionId) {
      return;
    }
    sendToRenderer(MESSAGE.EXECUTION_UPDATED, {
      data: { pipelineExecutionId },
    });
  };

  startExecution = async (
    input: IStartExecutionInput,
  ): Promise<IPipelineExecution | null> => {
    const [execution] = await pipelineExecutionDB.createExecution({
      pipelineId: input.pipelineId || null,
      workflowId: input.workflowId || null,
      campaignId: input.campaignId || null,
      triggerType: input.triggerType,
      scheduleId: input.scheduleId || null,
      scheduleStepId: input.scheduleStepId || null,
      status: AgentScheduleStatus.RUNNING,
      startedAt: Date.now(),
    });
    this.notify(execution?.id);
    return execution;
  };

  skipExecution = async (
    input: IStartExecutionInput,
    skipReason: string,
  ): Promise<void> => {
    logEveryWhere({
      message: `run skipped — ${skipReason}: ${JSON.stringify(input)}`,
    });
    const now = Date.now();
    const [execution] = await pipelineExecutionDB.createExecution({
      pipelineId: input.pipelineId || null,
      workflowId: input.workflowId || null,
      campaignId: input.campaignId || null,
      triggerType: input.triggerType,
      scheduleId: input.scheduleId || null,
      scheduleStepId: input.scheduleStepId || null,
      status: AgentScheduleStatus.SKIPPED,
      skipReason,
      startedAt: now,
      finishedAt: now,
    });
    this.notify(execution?.id);
  };

  finishExecution = async (
    pipelineExecutionId: number,
    input: IFinishExecutionInput = {},
  ): Promise<void> => {
    const [execution] =
      await pipelineExecutionDB.getOneExecution(pipelineExecutionId);
    const listStep = execution?.listStep || [];

    let status = AgentScheduleStatus.SUCCESS;
    let errorMessage = input.errorMessage;
    if (input.isCancelled) {
      status = AgentScheduleStatus.INTERRUPTED;
    } else if (input.errorMessage) {
      status = AgentScheduleStatus.ERROR;
    } else {
      const failedStep = listStep.find(
        (step) => step.status === AgentScheduleStatus.ERROR,
      );
      if (failedStep) {
        status = AgentScheduleStatus.ERROR;
        errorMessage = failedStep.errorMessage;
      }
    }

    const now = Date.now();
    for (const step of listStep) {
      if (step.status === AgentScheduleStatus.RUNNING && step.id) {
        await pipelineExecutionDB.updateStep(step.id, {
          status: AgentScheduleStatus.INTERRUPTED,
          finishedAt: now,
        });
      }
    }

    await pipelineExecutionDB.updateExecution(pipelineExecutionId, {
      status,
      errorMessage: errorMessage
        ? toSafeText(errorMessage, MAX_ERROR_LENGTH).text
        : undefined,
      profileTotal: input.profileTotal,
      profileSuccess: input.profileSuccess,
      finishedAt: now,
    });
    this.notify(pipelineExecutionId);
  };

  startStep = async (
    pipelineExecutionId: number,
    input: IStartStepInput,
  ): Promise<IPipelineExecutionStep | null> => {
    const [step] = await pipelineExecutionDB.createStep({
      pipelineExecutionId,
      pipelineStepId: input.pipelineStepId || null,
      stepType: input.stepType,
      workflowId: input.workflowId || null,
      campaignId: input.campaignId || null,
      status: AgentScheduleStatus.RUNNING,
      startedAt: Date.now(),
    });
    this.notify(pipelineExecutionId);
    return step;
  };

  finishStep = async (
    pipelineExecutionId: number,
    stepId: number,
    input: IFinishStepInput,
  ): Promise<IPipelineExecutionStep | null> => {
    let isTruncated = false;
    const cut = (text: string | undefined, maxLength: number) => {
      if (!text) {
        return undefined;
      }
      const safe = toSafeText(text, maxLength);
      isTruncated = isTruncated || safe.isTruncated;
      return safe.text;
    };

    const result = cut(input.result, MAX_RESULT_LENGTH);
    const errorMessage = cut(input.errorMessage, MAX_ERROR_LENGTH);

    let outputs: string | undefined;
    if (input.outputs) {
      const serialized = serializeOutputs(input.outputs);
      outputs = serialized.text;
      isTruncated = isTruncated || serialized.isTruncated;
    }
    let toolCalls: string | undefined;
    if (input.toolCalls) {
      const serialized = serializeToolCalls(input.toolCalls);
      if (serialized) {
        toolCalls = serialized.text;
        isTruncated = isTruncated || serialized.isTruncated;
      }
    }

    const [step] = await pipelineExecutionDB.updateStep(stepId, {
      status: input.status,
      result,
      errorMessage,
      outputs,
      toolCalls,
      profileTotal: input.profileTotal,
      profileSuccess: input.profileSuccess,
      profileFailed: input.profileFailed,
      isTruncated,
      finishedAt: Date.now(),
    });
    this.notify(pipelineExecutionId);
    return step;
  };

  failStep = async (
    pipelineExecutionId: number,
    input: IStartStepInput,
    errorMessage: string,
  ): Promise<IPipelineExecutionStep | null> => {
    const now = Date.now();
    const safe = toSafeText(errorMessage, MAX_ERROR_LENGTH);
    const [step] = await pipelineExecutionDB.createStep({
      pipelineExecutionId,
      pipelineStepId: input.pipelineStepId || null,
      stepType: input.stepType,
      workflowId: input.workflowId || null,
      campaignId: input.campaignId || null,
      status: AgentScheduleStatus.ERROR,
      errorMessage: safe.text,
      isTruncated: safe.isTruncated,
      startedAt: now,
      finishedAt: now,
    });
    this.notify(pipelineExecutionId);
    return step;
  };

  // a step the pipeline did not run because its condition said skip
  skipStep = async (
    pipelineExecutionId: number,
    input: IStartStepInput,
    reason: string,
  ): Promise<IPipelineExecutionStep | null> => {
    const now = Date.now();
    const [step] = await pipelineExecutionDB.createStep({
      pipelineExecutionId,
      pipelineStepId: input.pipelineStepId || null,
      stepType: input.stepType,
      workflowId: input.workflowId || null,
      campaignId: input.campaignId || null,
      status: AgentScheduleStatus.SKIPPED,
      result: toSafeText(reason, MAX_ERROR_LENGTH).text,
      startedAt: now,
      finishedAt: now,
    });
    this.notify(pipelineExecutionId);
    return step;
  };

  // the app closed while these were running: they will never finish
  recoverOnStartup = async (): Promise<void> => {
    await pipelineExecutionDB.recoverOnStartup();
  };
}

export type { IToolCallEntry };
export const executionHistoryService = new ExecutionHistoryService();
