import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import {
  createMainAgent,
  createAgentFromProfile,
  createLLM,
} from "@/electron/agentCore";
import { ToolContext } from "@/electron/agentCore/toolContext";
import { scheduleDB } from "@/electron/database/schedule";
import { appLogDB } from "@/electron/database/appLog";
import { agentProfileDB } from "@/electron/database/agentProfile";
import { pipelineStepDB } from "@/electron/database/pipelineStep";
import { pipelineDB } from "@/electron/database/pipeline";
import { preferenceService } from "@/electron/service/preference";
import { telegramBotService } from "@/electron/chatGateway/adapters/telegram";
import { logEveryWhere } from "@/electron/service/util";
import { normalizeAgentMessageContent } from "@/service/agentMessageContent";
import { notifyStepFailure } from "./util";
import {
  LLMProvider,
  StepType,
  StepConditionType,
  AgentScheduleStatus,
  AppLogType,
  type IPipelineStep,
  type IAppLog,
} from "@/electron/type";

const RETRY_POLL_INTERVAL_MS = 30_000;

export const runAgentStep = async (
  scheduleId: number,
  pipelineId: number | undefined,
  containerName: string,
  job: IPipelineStep,
  prevLog: IAppLog | null,
  previousOutputsText = "",
  encryptKeyOverride?: string,
): Promise<IAppLog> => {
  const shouldSkip = await evaluateCondition(job, prevLog);
  if (shouldSkip) {
    const [log] = await appLogDB.createAppLog({
      logType: AppLogType.SCHEDULE,
      scheduleId,
      pipelineId,
      stepId: job.id,
      action: StepType.AGENT,
      status: AgentScheduleStatus.SKIPPED,
      errorMessage: "Condition evaluated to skip",
      startedAt: Date.now(),
      finishedAt: Date.now(),
    });
    return log!;
  }

  const [logEntry] = await appLogDB.createAppLog({
    logType: AppLogType.SCHEDULE,
    scheduleId,
    pipelineId,
    stepId: job.id,
    action: StepType.AGENT,
    status: AgentScheduleStatus.RUNNING,
    retryCount: 0,
    startedAt: Date.now(),
  });

  return runWithRetry(
    containerName,
    job,
    logEntry!,
    prevLog,
    0,
    previousOutputsText,
    encryptKeyOverride,
  );
};

const runWithRetry = async (
  containerName: string,
  job: IPipelineStep,
  logEntry: IAppLog,
  prevLog: IAppLog | null,
  attempt: number,
  previousOutputsText = "",
  encryptKeyOverride?: string,
): Promise<IAppLog> => {
  try {
    const result = await invokeAgent(
      job,
      prevLog,
      previousOutputsText,
      encryptKeyOverride,
    );
    const [updated] = await appLogDB.updateAppLog(logEntry.id!, {
      status: AgentScheduleStatus.SUCCESS,
      result,
      retryCount: attempt,
      finishedAt: Date.now(),
    });
    return updated!;
  } catch (err: any) {
    const maxRetries = job.maxRetries || 0;

    if (attempt < maxRetries) {
      const delayMs = (job.retryDelayMinutes || 5) * 60_000;
      const [updated] = await appLogDB.updateAppLog(logEntry.id!, {
        status: AgentScheduleStatus.RETRYING,
        errorMessage: err?.message,
        retryCount: attempt + 1,
        nextRetryAt: Date.now() + delayMs,
      });
      return updated!;
    }

    const [failed] = await appLogDB.updateAppLog(logEntry.id!, {
      status: AgentScheduleStatus.ERROR,
      errorMessage: err?.message,
      retryCount: attempt,
      finishedAt: Date.now(),
    });
    await notifyStepFailure(containerName, job, err?.message);
    return failed!;
  }
};

const invokeAgent = async (
  job: IPipelineStep,
  prevLog: IAppLog | null,
  previousOutputsText = "",
  encryptKeyOverride?: string,
): Promise<string> => {
  const memoryFile = job.memoryFileKey
    ? `AGENT_${job.memoryFileKey}.md`
    : `AGENT_STEP_${job.id}.md`;

  const toolContext = new ToolContext();
  toolContext.update({ autoApprove: true });

  if (encryptKeyOverride !== undefined) {
    if (encryptKeyOverride) {
      toolContext.update({ encryptKey: encryptKeyOverride });
    }
  } else if (job.hasEncryptKey) {
    try {
      const [agentEncryptKey, agentEncryptKeyErr] =
        await pipelineStepDB.getEncryptKey(job.id!);
      if (agentEncryptKeyErr) {
        logEveryWhere({
          message: `agentJobRunner: failed to get encryptKey for job ${job.id}: ${agentEncryptKeyErr?.message}`,
        });
      } else if (agentEncryptKey) {
        toolContext.update({ encryptKey: agentEncryptKey });
      }
    } catch (err: any) {
      logEveryWhere({
        message: `agentJobRunner: failed to get encryptKey for job ${job.id}: ${err?.message}`,
      });
    }
  }

  if (job.toolContextJson) {
    try {
      const ctx = JSON.parse(job.toolContextJson);
      if (ctx.nodeEndpointGroupId) {
        toolContext.update({ nodeEndpointGroupId: ctx.nodeEndpointGroupId });
      }
    } catch {
      logEveryWhere({
        message: `agentJobRunner: failed to parse toolContextJson for job ${job.id}`,
      });
    }
  }

  const [preference] = await preferenceService.getOnePreference();

  // If the job has agentProfileId, run it using that agent profile's config
  let agentCreator: { agent: any; cleanup: () => Promise<void> };
  if (job.agentProfileId) {
    const [profile] = await agentProfileDB.getOneAgentProfile(
      job.agentProfileId,
    );
    if (!profile) {
      throw new Error(
        `AgentProfile #${job.agentProfileId} not found for job ${job.id}`,
      );
    }
    if (profile.isMainAgent) {
      agentCreator = await createMainAgent({
        provider: job.llmProvider as LLMProvider,
        toolContext,
        memoryFile,
      });
    } else {
      agentCreator = await createAgentFromProfile({
        profile,
        toolContext,
      });
    }
  } else {
    agentCreator = await createMainAgent({
      provider: job.llmProvider as LLMProvider,
      toolContext,
      memoryFile,
    });
  }

  const { agent, cleanup } = agentCreator;

  try {
    let prompt = job.prompt || "";

    if (job.useOutputFromPrev && (prevLog?.result || previousOutputsText)) {
      let previousResult = prevLog?.result || "";
      if (previousOutputsText) {
        previousResult += `\n\n[Workflow outputs]\n${previousOutputsText}`;
      }
      prompt = `[Previous task result]\n${previousResult.trim()}\n\n[Your task]\n${prompt}`;
    }

    const notifyInstruction = buildNotifyInstruction(job, preference);
    if (notifyInstruction) {
      prompt = `${prompt}\n\n${notifyInstruction}`;
    }

    const config = {
      configurable: { thread_id: `step_${job.id}` },
    };
    const response = await (agent as any).invoke(
      { messages: [new HumanMessage(prompt)] },
      config,
    );

    const lastMessage = response?.messages?.[response.messages.length - 1];
    const rawResult = normalizeAgentMessageContent(lastMessage?.content);
    return await sendNotificationIfNeeded(job, preference, rawResult);
  } finally {
    await cleanup();
  }
};

const buildNotifyInstruction = (
  job: IPipelineStep,
  preference: any,
): string => {
  if (!job.notifyPlatform) {
    return "";
  }

  const chatId = preference?.chatIdTelegram?.toString() || "";
  const botToken = preference?.botTokenTelegram || "";

  if (!chatId || !botToken) {
    return "";
  }

  if (job.notifyOnlyIfAgentSays) {
    return `If your analysis warrants a notification, end your response with [NOTIFY] on its own line. If there is nothing significant to report, end with [NO_NOTIFY].`;
  }

  return "";
};

const sendNotificationIfNeeded = async (
  job: IPipelineStep,
  preference: any,
  result: string,
): Promise<string> => {
  if (!job.notifyPlatform) {
    return result;
  }

  const chatId = preference?.chatIdTelegram?.toString() || "";
  const botToken = preference?.botTokenTelegram || "";

  if (!chatId || !botToken) {
    return result;
  }

  let shouldNotify = false;
  let cleanedResult = result;

  if (job.notifyOnlyIfAgentSays) {
    if (/\[NOTIFY\]/i.test(result)) {
      shouldNotify = true;
    }
    cleanedResult = result.replace(/\[(NO_)?NOTIFY\]\s*/gi, "").trim();
  } else {
    shouldNotify = true;
  }

  if (shouldNotify) {
    try {
      await telegramBotService.sendMessage(botToken, cleanedResult, chatId);
    } catch (err: any) {
      logEveryWhere({
        message: `agentJobRunner.sendNotificationIfNeeded() error: ${err?.message}`,
      });
    }
  }

  return cleanedResult;
};

const evaluateCondition = async (
  job: IPipelineStep,
  prevLog: IAppLog | null,
): Promise<boolean> => {
  const conditionType = job.conditionType || StepConditionType.NONE;

  if (conditionType === StepConditionType.NONE) {
    return false;
  }

  if (conditionType === StepConditionType.SKIP_IF_PREV_FAILED) {
    return prevLog?.status !== AgentScheduleStatus.SUCCESS;
  }

  if (conditionType === StepConditionType.LLM) {
    if (!prevLog?.result || !job.conditionPrompt) {
      return false;
    }
    return evaluateLlmCondition(
      job.conditionPrompt,
      prevLog.result,
      (job.llmProvider as LLMProvider) || LLMProvider.CLAUDE,
    );
  }

  return false;
};

const evaluateLlmCondition = async (
  conditionPrompt: string,
  prevResult: string,
  provider: LLMProvider,
): Promise<boolean> => {
  try {
    const llm = await createLLM(provider, 0);
    const response = await llm.invoke([
      new SystemMessage(
        "You are a condition evaluator. Answer only YES or NO. Do not add any other text.",
      ),
      new HumanMessage(
        `Previous result:\n${prevResult}\n\nCondition: ${conditionPrompt}\n\nShould the next task run? Answer YES or NO.`,
      ),
    ]);
    const answer =
      typeof response.content === "string"
        ? response.content.trim().toUpperCase()
        : "";
    return !answer.startsWith("YES");
  } catch (err: any) {
    logEveryWhere({
      message: `agentJobRunner: LLM condition eval error: ${err?.message}`,
    });
    return false;
  }
};

let retryPollTimer: NodeJS.Timeout | null = null;

export const startAgentRetryPoller = (): void => {
  if (retryPollTimer) {
    return;
  }
  retryPollTimer = setInterval(async () => {
    try {
      await processRetries();
    } catch (err: any) {
      logEveryWhere({
        message: `agentJobRunner retry poller error: ${err?.message}`,
      });
    }
  }, RETRY_POLL_INTERVAL_MS);
};

export const stopAgentRetryPoller = (): void => {
  if (retryPollTimer) {
    clearInterval(retryPollTimer);
    retryPollTimer = null;
  }
};

const processRetries = async (): Promise<void> => {
  const retryingLogs = await appLogDB.getRetryingScheduleLogs(Date.now());
  if (!retryingLogs || retryingLogs.length === 0) {
    return;
  }

  for (const log of retryingLogs) {
    if (!log.stepId) {
      continue;
    }
    const [job] = await pipelineStepDB.getOneStep(log.stepId);
    if (!job) {
      continue;
    }
    const schedule = log.scheduleId
      ? (await scheduleDB.getOneSchedule(log.scheduleId))[0]
      : null;
    const containerName = schedule?.name || job.pipeline?.name || "";

    const prevLog = await getPrevStepLog(log.scheduleId || 0, job);
    await runWithRetry(containerName, job, log, prevLog, log.retryCount || 0);
  }
};

const getPrevStepLog = async (
  scheduleId: number,
  currentStep: IPipelineStep,
): Promise<IAppLog | null> => {
  try {
    if (!currentStep.pipelineId) {
      return null;
    }
    const [pipeline] = await pipelineDB.getOnePipeline(currentStep.pipelineId);
    if (!pipeline) {
      return null;
    }
    const sortedSteps = (pipeline.listStep || []).sort(
      (a, b) => (a.order || 0) - (b.order || 0),
    );
    const currentIdx = sortedSteps.findIndex((s) => s.id === currentStep.id);
    if (currentIdx <= 0) {
      return null;
    }
    const prevStepId = sortedSteps[currentIdx - 1].id!;
    return appLogDB.getLatestScheduleStepLog(scheduleId, prevStepId);
  } catch {
    return null;
  }
};
