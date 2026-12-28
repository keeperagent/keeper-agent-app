/*
  TelegramBotService — Remote campaign runner via Telegram bot.

  Commands:
    /connect  — Link the bot to a chat by saving the chat ID.
    /campaign — List all campaigns (paginated, 15 per page, with search).
    /run      — Start the guided workflow-run flow (see steps below).
    /stop     — Stop the last run that was started from Telegram.

  Campaign list & search:
    - Both /campaign and /run show paginated results (15 per page).
    - "Search campaign" button prompts the user to type a campaign name.
    - Prev/Next buttons navigate between pages.

  Run-workflow flow (4 steps):

    Step 1 – Select workflow & choose path
      User picks a campaign → picks a workflow → sees options:
        • "Set variables" → go to Step 2a
        • "Skip variables" → go to Step 3
        • "Quick run"      → skip everything, go to Step 4 (confirm)
        • "Re-run"         → restore last run config, go to Step 4

    Step 2 – Set workflow variables
      a) One at a time  — pick a variable, type a value.
      b) Set all at once — send `varName=value` lines in one message.
      c) Skip / Next step → go to Step 3.

    Step 3 – Encrypt key (optional)
      User can enter an encrypt key or skip it → go to Step 4.

    Step 4 – Confirm & run
      Shows a summary (campaign, workflow, variables, encrypt key).
      "Run now" starts the workflow and saves the config
      for future re-runs. "Cancel" aborts the flow.

  Status reporting:
    - After a workflow starts via Telegram, a periodic status report is sent
      every 15 seconds showing progress (completed/total profiles).
    - When the workflow completes or fails, a final message is sent.
    - Status monitoring stops when the run ends, wherever it was stopped.

  Session management:
    - Each chat gets one ITelegramRunSession stored in runSessionMap.
    - Sessions expire after 10 minutes (SESSION_TTL_MS).
    - Expired sessions are cleaned up every 5 minutes.
    - Last-run configs are kept in lastRunConfigMap for the "Re-run" shortcut.

  Regular chat messages (not a command or workflow input) are forwarded to the KeeperAgent via AgentChatBridge.
*/

import { Telegraf } from "telegraf";
import { preferenceService } from "@/electron/service/preference";
import { campaignDB } from "@/electron/database/campaign";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { workflowDB } from "@/electron/database/workflow";
import { TELEGRAM_BOT } from "@/electron/constant";
import { IWorkflowVariable } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { agentChatBridge } from "@/electron/chatGateway/bridge";
import { runCoordinator } from "@/electron/execution/runCoordinator";
import { runManager } from "@/electron/simulator/workflow/runManager";
import { checkLicense } from "@/electron/simulator/workflow/prepareRun";
import { ChatPlatform, IPlatformMessage } from "@/electron/chatGateway/types";
import { createTelegramChatAdapter } from "./chatAdapter";
import {
  IMarkUpInline,
  ITelegramRunSession,
  ILastRunConfig,
  ICampaignSearchContext,
  SESSION_TTL_MS,
  AWAITING_ENCRYPT_KEY,
  AWAITING_BATCH_VARIABLES,
  CAMPAIGN_PAGE_SIZE,
  STATUS_REPORT_INTERVAL_MS,
  escapeHtml,
  toSingleLineButtons,
  parseIds,
  buildAction,
  cancelButton,
  backButton,
  getRegexAction,
} from "./util";

// the last run that was started from Telegram
type ITelegramRun = {
  runId: string;
  campaignId: number;
  workflowName: string;
  campaignName: string;
};

class TelegramBotService {
  private mapTelegramBot: Map<string, Telegraf>;
  private runSessionMap = new Map<number, ITelegramRunSession>();
  private lastRunConfigMap = new Map<string, ILastRunConfig>();
  private campaignSearchMap = new Map<number, ICampaignSearchContext>();
  private cleanupIntervalId: ReturnType<typeof setInterval> | null = null;
  private statusMonitorId: ReturnType<typeof setInterval> | null = null;
  private monitoredRun: ITelegramRun | null = null;
  // Handler for agent chat — set externally via setFreeTextHandler.
  private freeTextHandler:
    | ((message: IPlatformMessage) => Promise<void>)
    | null = null;

  setFreeTextHandler = (
    handler: (message: IPlatformMessage) => Promise<void>,
  ) => {
    this.freeTextHandler = handler;
  };

  constructor() {
    this.mapTelegramBot = new Map();
  }

  private getTelegramBot = async (
    botToken: string,
  ): Promise<[Telegraf | null, Error | null]> => {
    if (this.mapTelegramBot.has(botToken)) {
      return [this.mapTelegramBot.get(botToken)!, null];
    }

    return this.initTelegramBot(botToken);
  };

  initTelegramBot = async (
    botToken: string,
  ): Promise<[Telegraf | null, Error | null]> => {
    try {
      const currentBot = this.mapTelegramBot.get(botToken);
      if (currentBot) {
        currentBot.stop();
      }

      const newBot = new Telegraf(botToken);
      this.mapTelegramBot.set(botToken, newBot);
      return [newBot, null];
    } catch (err: any) {
      logEveryWhere({ message: `initTelegramBot() error: ${err?.message}` });
      return [null, err];
    }
  };

  sendMessage = async (
    botToken: string,
    message: string,
    chatId: string,
    imageGIF?: string,
  ): Promise<Error | null> => {
    try {
      if (!chatId) {
        return Error("missing chat id");
      }

      const [telegramBot, err] = await this.getTelegramBot(botToken);
      if (!telegramBot || err) {
        return err;
      }

      if (imageGIF) {
        await telegramBot.telegram.sendAnimation(chatId, imageGIF, {
          caption: message,
          parse_mode: "HTML",
        });
      } else {
        await telegramBot.telegram.sendMessage(chatId, message, {
          parse_mode: "HTML",
        });
      }

      return null;
    } catch (err: any) {
      return err;
    }
  };

  private replyMessage = (ctx: any, message: string, listAction?: any) => {
    ctx.reply(
      message,
      listAction && { reply_markup: { inline_keyboard: listAction } },
    );
  };

  private replyHTML = (ctx: any, message: string, markup?: any[][]) => {
    ctx.reply(message, {
      parse_mode: "HTML",
      ...(markup && { reply_markup: { inline_keyboard: markup } }),
    });
  };

  private getSession = (chatId?: number) => {
    if (!chatId) {
      return undefined;
    }

    const session = this.runSessionMap.get(chatId);
    if (session && Date.now() - session.createdAt > SESSION_TTL_MS) {
      this.runSessionMap.delete(chatId);
      return undefined;
    }

    return session;
  };

  private cleanExpiredSessions = () => {
    const now = Date.now();
    for (const [chatId, session] of this.runSessionMap) {
      if (now - session.createdAt > SESSION_TTL_MS) {
        this.runSessionMap.delete(chatId);
      }
    }
  };

  private startStatusMonitor = (telegramRun: ITelegramRun) => {
    this.stopStatusMonitor();
    this.monitoredRun = telegramRun;
    this.statusMonitorId = setInterval(
      this.reportStatus,
      STATUS_REPORT_INTERVAL_MS,
    );
  };

  private reportStatus = async () => {
    if (!this.monitoredRun) {
      return;
    }
    const { runId, campaignId, workflowName, campaignName } = this.monitoredRun;
    if (!runManager.get(runId)) {
      this.stopStatusMonitor(); // stopped in the app
      return;
    }

    try {
      const [totalProfile, totalUnFinished, err] =
        await campaignProfileDB.getCampaignProfileStatus(campaignId);
      if (err) {
        return;
      }

      const completed = totalProfile - totalUnFinished;
      const progress =
        totalProfile > 0 ? Math.round((completed / totalProfile) * 100) : 0;
      await this.sendToUser(
        `📊 <b>Status Update</b>\n\n` +
          `<b>Campaign:</b> ${escapeHtml(campaignName)}\n` +
          `<b>Workflow:</b> ${escapeHtml(workflowName)}\n` +
          `<b>Progress:</b> ${completed}/${totalProfile} profiles (${progress}%)`,
      );
    } catch (error) {
      logEveryWhere({
        message: `Status monitor error: ${error}`,
      });
    }
  };

  private stopStatusMonitor = () => {
    if (this.statusMonitorId) {
      clearInterval(this.statusMonitorId);
      this.statusMonitorId = null;
    }
    this.monitoredRun = null;
  };

  // called for every run that ended by itself, also for runs that were not started from Telegram
  reportRunEnded = async (runId: string, errorMessage?: string) => {
    if (this.monitoredRun?.runId !== runId) {
      return;
    }
    const { campaignId, workflowName, campaignName } = this.monitoredRun;
    this.stopStatusMonitor();

    try {
      const runInfo =
        `<b>Campaign:</b> ${escapeHtml(campaignName)}\n` +
        `<b>Workflow:</b> ${escapeHtml(workflowName)}\n`;
      if (errorMessage) {
        await this.sendToUser(
          `❌ <b>Workflow Failed</b>\n\n${runInfo}` +
            `<b>Error:</b> ${escapeHtml(errorMessage)}`,
        );
        return;
      }

      const [totalProfile, , err] =
        await campaignProfileDB.getCampaignProfileStatus(campaignId);
      await this.sendToUser(
        `✅ <b>Workflow Completed</b>\n\n${runInfo}` +
          `<b>Total profiles:</b> ${err ? "N/A" : totalProfile}`,
      );
    } catch (error) {
      logEveryWhere({
        message: `Report workflow ended error: ${error}`,
      });
    }
  };

  private sendToUser = async (message: string) => {
    const [preference] = await preferenceService.getOnePreference();
    await this.sendMessage(
      preference?.botTokenTelegram || "",
      message,
      preference?.chatIdTelegram?.toString() || "",
    );
  };

  private runWorkflow = async (
    ctx: any,
    session: ITelegramRunSession,
    workflowName: string,
    campaignName: string,
    overrideListVariable?: IWorkflowVariable[],
  ) => {
    const runInfo = `Workflow "<b>${escapeHtml(workflowName)}</b>" from campaign "<b>${escapeHtml(campaignName)}</b>"`;
    const campaignId = Number(session.campaignId);
    try {
      // before the start, so the answer below is not "started" for a run that fails at once
      const licenseErr = await checkLicense();
      if (licenseErr) {
        throw licenseErr;
      }

      const { runId, reason, isWaiting } =
        await runCoordinator.restartWorkflowManually({
          workflowId: Number(session.workflowId),
          campaignId,
          encryptKey: session.encryptKey,
          overrideListVariable,
          shouldResetRound: true, // every profile runs again
        });
      if (!runId) {
        throw new Error(reason);
      }

      this.startStatusMonitor({
        runId,
        campaignId,
        workflowName,
        campaignName,
      });
      this.replyHTML(
        ctx,
        isWaiting
          ? `${runInfo} is waiting in the queue ⏳ It starts by itself when another workflow ends`
          : `${runInfo} started ⚡️`,
      );
    } catch (err: any) {
      this.replyHTML(
        ctx,
        `${runInfo} could not start. ${escapeHtml(err?.message || "")}`,
      );
    }
  };

  private stopLastRun = async (ctx: any) => {
    const telegramRun = this.monitoredRun;
    const run = telegramRun && runManager.get(telegramRun.runId);
    this.stopStatusMonitor();
    if (!telegramRun || !run) {
      this.replyMessage(ctx, "No workflow started from Telegram is running");
      return;
    }

    try {
      await run.stopWorkflow();
      this.replyHTML(
        ctx,
        `Stopped workflow "<b>${escapeHtml(telegramRun.workflowName)}</b>"`,
      );
    } catch (err: any) {
      this.replyMessage(ctx, `Could not stop cleanly: ${err?.message}`);
    }
  };

  private getLastRunKey = (workflowId: string, campaignId: string) => {
    return `${workflowId}_${campaignId}`;
  };

  private getWorkflowVariables = async (workflowId: string) => {
    const [workflow, err] = await workflowDB.getOneWorkflow(Number(workflowId));
    if (err) {
      return {
        workflow: null,
        listVariable: [],
        err,
      };
    }
    return {
      workflow: workflow,
      listVariable: workflow?.listVariable || [],
      err: null,
    };
  };

  private showStep1 = async (
    ctx: any,
    workflowId: string,
    campaignId: string,
  ) => {
    const { listVariable, err: wfErr } =
      await this.getWorkflowVariables(workflowId);

    if (wfErr) {
      this.replyMessage(ctx, "Cannot load workflow. Error: " + wfErr);
      return;
    }

    const quickRunBtn = {
      text: "🚀 Quick run",
      callback_data: buildAction(
        TELEGRAM_BOT.ACTION_QUICK_RUN,
        workflowId,
        campaignId,
      ),
    };

    const lastRunConfig = this.lastRunConfigMap.get(
      this.getLastRunKey(workflowId, campaignId),
    );
    const rerunBtn = lastRunConfig
      ? {
          text: "🔄 Re-run last settings",
          callback_data: buildAction(
            TELEGRAM_BOT.ACTION_RERUN,
            workflowId,
            campaignId,
          ),
        }
      : null;
    const shortcutRow = rerunBtn ? [quickRunBtn, rerunBtn] : [quickRunBtn];

    if (listVariable.length > 0) {
      const varList = listVariable
        .map((v) => {
          const name = v.label || v.variable;
          return v.value ? `  • ${name} (default: ${v.value})` : `  • ${name}`;
        })
        .join("\n");

      let hint = `\n\n💡 <i>Quick run = skip variables & encrypt key, use defaults</i>`;
      if (lastRunConfig) {
        const lastVars = Object.entries(lastRunConfig.variables)
          .map(([key, value]) => `${key}=${value}`)
          .join(", ");
        hint += `\n🔄 <i>Re-run = use last settings${lastVars ? `: ${lastVars}` : ""}${lastRunConfig.encryptKey ? ", with encrypt key" : ""}</i>`;
      }

      ctx.reply(
        `This workflow has ${listVariable.length} variable(s):\n${varList}\n\nDo you want to set variables?` +
          hint,
        {
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: "✏️ Set variables",
                  callback_data: buildAction(
                    TELEGRAM_BOT.ACTION_SET_VARIABLES,
                    workflowId,
                    campaignId,
                  ),
                },
                {
                  text: "⏭️ Skip variables",
                  callback_data: buildAction(
                    TELEGRAM_BOT.ACTION_SKIP_VARIABLES,
                    workflowId,
                    campaignId,
                  ),
                },
              ],
              shortcutRow,
              [cancelButton(workflowId, campaignId)],
            ],
          },
        },
      );
    } else {
      let hint = `\n\n💡 <i>Quick run = skip encrypt key, run immediately</i>`;
      if (lastRunConfig) {
        hint += `\n🔄 <i>Re-run = use last settings${lastRunConfig.encryptKey ? ", with encrypt key" : ""}</i>`;
      }

      ctx.reply(`Do you want to set an encrypt key?` + hint, {
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "Enter encrypt key",
                callback_data: buildAction(
                  TELEGRAM_BOT.ACTION_ENTER_ENCRYPT_KEY + "_",
                  workflowId,
                  campaignId,
                ),
              },
              {
                text: "Skip encrypt key",
                callback_data: buildAction(
                  TELEGRAM_BOT.ACTION_SKIP_ENCRYPT_KEY + "_",
                  workflowId,
                  campaignId,
                ),
              },
            ],
            shortcutRow,
            [cancelButton(workflowId, campaignId)],
          ],
        },
      });
    }
  };

  private showVariableList = (
    ctx: any,
    listVariable: IWorkflowVariable[],
    session: ITelegramRunSession,
  ) => {
    const { workflowId, campaignId } = session;
    const buttons = listVariable.map((variable) => {
      const userVal = session.variables[variable.variable];
      const displayName = variable.label || variable.variable;
      let text = displayName;
      if (userVal) {
        text += ` = ${userVal}`;
      } else if (variable.value) {
        text += ` (default: ${variable.value})`;
      }

      return {
        text,
        callback_data: `${TELEGRAM_BOT.ACTION_SET_A_VARIABLE}${variable.variable}_${workflowId}_${campaignId}`,
      };
    });

    const markup = toSingleLineButtons(buttons);
    markup.push([
      {
        text: "📝 Set all at once",
        callback_data: buildAction(
          TELEGRAM_BOT.ACTION_SET_ALL_VARIABLES,
          workflowId,
          campaignId,
        ),
      },
    ]);

    markup.push([
      backButton(TELEGRAM_BOT.ACTION_BACK_TO_STEP1, workflowId, campaignId),
      {
        text: "▶️ Next step",
        callback_data: buildAction(
          TELEGRAM_BOT.ACTION_NEXT_STEP_VARIABLE,
          workflowId,
          campaignId,
        ),
      },
      cancelButton(workflowId, campaignId),
    ]);

    ctx.reply("Select a variable to set, or set all at once:", {
      reply_markup: { inline_keyboard: markup },
    });
  };

  private showEncryptKeyOptions = async (
    ctx: any,
    workflowId: string,
    campaignId: string,
  ) => {
    const { listVariable } = await this.getWorkflowVariables(workflowId);
    const backTarget =
      listVariable.length > 0
        ? TELEGRAM_BOT.ACTION_BACK_TO_VARLIST
        : TELEGRAM_BOT.ACTION_BACK_TO_STEP1;

    ctx.reply("Do you want to set an encrypt key?", {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "Enter encrypt key",
              callback_data: buildAction(
                TELEGRAM_BOT.ACTION_ENTER_ENCRYPT_KEY + "_",
                workflowId,
                campaignId,
              ),
            },
            {
              text: "Skip encrypt key",
              callback_data: buildAction(
                TELEGRAM_BOT.ACTION_SKIP_ENCRYPT_KEY + "_",
                workflowId,
                campaignId,
              ),
            },
          ],
          [
            backButton(backTarget, workflowId, campaignId),
            cancelButton(workflowId, campaignId),
          ],
        ],
      },
    });
  };

  private showConfirmation = async (ctx: any, chatId: number) => {
    const session = this.getSession(chatId);
    if (!session) {
      return;
    }

    const { workflowId, campaignId, variables, encryptKey } = session;
    const { workflow } = await this.getWorkflowVariables(workflowId);
    const [campaignFound] = await campaignDB.getOneCampaign(Number(campaignId));

    const campaignName = escapeHtml(campaignFound?.name || "Unknown");
    const workflowName = escapeHtml(workflow?.name || "Unknown");

    let msg = `<b>📋 Confirm Run</b>\n\n`;
    msg += `<b>Campaign:</b> ${campaignName}\n`;
    msg += `<b>Workflow:</b> ${workflowName}\n`;
    msg += `<b>Encrypt key:</b> ${encryptKey ? "Yes (set)" : "No"}\n`;

    const varEntries = Object.entries(variables);
    if (varEntries.length > 0) {
      msg += `\n<b>Variables:</b>\n`;
      varEntries.forEach(([name, val]) => {
        msg += `  • <b>${escapeHtml(name)}</b> = ${escapeHtml(val)}\n`;
      });
    }

    this.replyHTML(ctx, msg, [
      [
        {
          text: "🚀 Run now",
          callback_data: buildAction(
            TELEGRAM_BOT.ACTION_CONFIRM_RUN,
            workflowId,
            campaignId,
          ),
        },
      ],
      [
        backButton(TELEGRAM_BOT.ACTION_BACK_TO_ENCRYPT, workflowId, campaignId),
        cancelButton(workflowId, campaignId),
      ],
    ]);
  };

  private showCampaignList = async (
    ctx: any,
    page: number,
    forAction: "run" | "list",
    searchText?: string,
  ) => {
    try {
      const [res] = await campaignDB.getListCampaign(
        page,
        CAMPAIGN_PAGE_SIZE,
        searchText,
      );

      if (!res || res.data.length === 0) {
        const noResultMsg = searchText
          ? `No campaigns found for "${searchText}"`
          : "No campaign found";
        this.replyMessage(ctx, noResultMsg, [
          [
            {
              text: "🔍 Search again",
              callback_data: `${TELEGRAM_BOT.ACTION_SEARCH_CAMPAIGN}${forAction}`,
            },
            {
              text: "📋 Show all",
              callback_data: `campaign_page_${forAction}_1_`,
            },
          ],
        ]);
        return;
      }

      if (forAction === "run") {
        const buttons = res.data.map((item) => ({
          text: item?.name || "",
          callback_data:
            TELEGRAM_BOT.ACTION_RUN_A_CAMPAIGN + (item?.id?.toString() || ""),
        }));
        const markup = toSingleLineButtons(buttons);

        const navRow: IMarkUpInline[] = [];
        if (page > 1) {
          navRow.push({
            text: "⬅️ Prev",
            callback_data: `campaign_page_run_${page - 1}_${searchText || ""}`,
          });
        }
        if (page < res.totalPage) {
          navRow.push({
            text: "Next ➡️",
            callback_data: `campaign_page_run_${page + 1}_${searchText || ""}`,
          });
        }

        const searchRow: IMarkUpInline[] = [
          {
            text: "🔍 Search campaign",
            callback_data: `${TELEGRAM_BOT.ACTION_SEARCH_CAMPAIGN}run`,
          },
        ];

        if (navRow.length > 0) {
          markup.push(navRow);
        }
        markup.push(searchRow);

        const title = searchText
          ? `Search results for "${searchText}" (${res.totalData} found, page ${page}/${res.totalPage})`
          : `Select a campaign to run (page ${page}/${res.totalPage})`;
        this.replyMessage(ctx, title, markup);
      } else {
        const names = res.data.map(
          (item, i) =>
            `${(page - 1) * CAMPAIGN_PAGE_SIZE + i + 1}. <b>${escapeHtml(item.name || "")}</b>`,
        );

        const navRow: IMarkUpInline[] = [];
        if (page > 1) {
          navRow.push({
            text: "⬅️ Prev",
            callback_data: `campaign_page_list_${page - 1}_${searchText || ""}`,
          });
        }
        if (page < res.totalPage) {
          navRow.push({
            text: "Next ➡️",
            callback_data: `campaign_page_list_${page + 1}_${searchText || ""}`,
          });
        }

        const markup: IMarkUpInline[][] = [];
        if (navRow.length > 0) {
          markup.push(navRow);
        }
        markup.push([
          {
            text: "🔍 Search campaign",
            callback_data: `${TELEGRAM_BOT.ACTION_SEARCH_CAMPAIGN}list`,
          },
          {
            text: "Run a campaign 🚀",
            callback_data: TELEGRAM_BOT.ACTION_RUN_CAMPAIGN,
          },
        ]);

        const title = searchText
          ? `Search results for "${escapeHtml(searchText)}" (${res.totalData} found, page ${page}/${res.totalPage})`
          : `<i>List of campaign (page ${page}/${res.totalPage}):</i>`;
        this.replyHTML(ctx, `${title}\n${names.join("\n")}`, markup);
      }
    } catch (error: any) {
      this.replyMessage(
        ctx,
        `An error occurred while getting campaigns: ${error?.message}`,
      );
    }
  };

  private runCampaign = async (ctx: any) => {
    await ctx.deleteMessage();
    await this.showCampaignList(ctx, 1, "run");
  };

  private runACampaign = async (ctx: any) => {
    try {
      await ctx.deleteMessage();
      const campaignID = ctx.match[0].replace(
        TELEGRAM_BOT.ACTION_RUN_A_CAMPAIGN,
        "",
      );

      const [foundCampaign, err] = await campaignDB.getOneCampaign(
        Number(campaignID),
      );
      if (err) {
        this.replyMessage(ctx, "An error occurred while running the campaign");
        return;
      }

      const listWorkflow = foundCampaign?.listWorkflow || [];
      if (listWorkflow.length === 0) {
        this.replyMessage(ctx, "No workflow found for this campaign");
        return;
      }

      const buttons = listWorkflow.map((workflow) => ({
        text: workflow?.name || "",
        callback_data: `${TELEGRAM_BOT.ACTION_RUN_WORKFLOW}${workflow?.id}_${campaignID}`,
      }));

      this.replyMessage(
        ctx,
        "Select a workflow to run 🚀",
        toSingleLineButtons(buttons),
      );
    } catch {
      this.replyMessage(ctx, "An error occurred while running the campaign");
    }
  };

  start = async () => {
    try {
      const [preference] = await preferenceService.getOnePreference();
      if (!preference?.isTelegramOn || !preference?.botTokenTelegram) {
        logEveryWhere({ message: "Telegram bot is not connected" });
        return;
      }

      const [telegramBot, err] = await this.initTelegramBot(
        preference.botTokenTelegram,
      );
      if (!telegramBot || err) {
        if (err)
          logEveryWhere({
            message: `startTelegramBot() error: ${err.message}`,
          });
        return;
      }

      logEveryWhere({ message: "Starting Telegram bot" });

      // Authorization middleware — only the registered chat can interact with the bot.
      // If no chat is registered yet, only /connect is allowed through (first-time setup).
      telegramBot.use(async (ctx, next) => {
        const [pref] = await preferenceService.getOnePreference();
        const authorizedChatId = pref?.chatIdTelegram;
        const incomingChatId = ctx.chat?.id;

        if (!authorizedChatId) {
          // No chat registered yet — only allow /connect so the owner can set up
          const text =
            ctx.message && "text" in ctx.message ? ctx.message.text : "";
          if (text?.startsWith(`/${TELEGRAM_BOT.COMMAND_CONNECT_BOT}`)) {
            return next();
          }
          return;
        }

        if (incomingChatId !== authorizedChatId) {
          logEveryWhere({
            message: `[TelegramBot] Rejected unauthorized chat: ${incomingChatId}`,
          });
          return;
        }

        return next();
      });

      telegramBot.telegram.setMyCommands([
        {
          command: TELEGRAM_BOT.COMMAND_CONNECT_BOT,
          description: "Connect bot",
        },
        {
          command: TELEGRAM_BOT.COMMAND_GET_ALL_CAMPAIGN,
          description: "Get all campaign",
        },
        {
          command: TELEGRAM_BOT.COMMAND_RUN_CAMPAIGN,
          description: "Run a campaign",
        },
        {
          command: TELEGRAM_BOT.COMMAND_STOP_CAMPAIGN,
          description: "Stop running a campaign",
        },
      ]);

      telegramBot.command(TELEGRAM_BOT.COMMAND_CONNECT_BOT, async (ctx) => {
        const chatIdTelegram = ctx.chat.id;
        ctx.reply(`Chat ID: ${chatIdTelegram}`);
        const [pref] = await preferenceService.getOnePreference();
        await preferenceService.updatePreference({
          chatIdTelegram,
          id: pref?.id,
        });
        logEveryWhere({ message: `Chat ID saved, chat id: ${chatIdTelegram}` });
      });

      telegramBot.command(
        TELEGRAM_BOT.COMMAND_GET_ALL_CAMPAIGN,
        async (ctx) => {
          await this.showCampaignList(ctx, 1, "list");
        },
      );

      telegramBot.action(TELEGRAM_BOT.ACTION_RUN_CAMPAIGN, (ctx) =>
        this.runCampaign(ctx),
      );
      telegramBot.command(TELEGRAM_BOT.COMMAND_RUN_CAMPAIGN, (ctx) =>
        this.runCampaign(ctx),
      );
      telegramBot.action(
        getRegexAction(TELEGRAM_BOT.ACTION_RUN_A_CAMPAIGN),
        (ctx) => this.runACampaign(ctx),
      );

      // Search campaign
      telegramBot.action(/^search_campaign_(run|list)$/, async (ctx) => {
        await ctx.deleteMessage();
        const forAction = ctx.match[1] as "run" | "list";
        const chatId = ctx.chat?.id;
        if (!chatId) {
          return;
        }

        this.campaignSearchMap.set(chatId, { forAction });
        ctx.reply("Enter campaign name to search:");
      });

      // Campaign pagination
      telegramBot.action(
        /^campaign_page_(run|list)_(\d+)_(.*)$/,
        async (ctx) => {
          await ctx.deleteMessage();
          const forAction = ctx.match[1] as "run" | "list";
          const page = Number(ctx.match[2]);
          const searchText = ctx.match[3] || undefined;
          await this.showCampaignList(ctx, page, forAction, searchText);
        },
      );

      // Step 1: After selecting a workflow
      telegramBot.action(/^run_workflow_[0-9_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const { workflowId, campaignId } = parseIds(ctx.match[0]);
        const chatId = ctx.chat?.id;
        if (!chatId) {
          return;
        }

        this.runSessionMap.set(chatId, {
          workflowId,
          campaignId,
          variables: {},
          createdAt: Date.now(),
        });

        await this.showStep1(ctx, workflowId, campaignId);
      });

      // Quick run
      telegramBot.action(/^quick_run_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const chatId = ctx.chat?.id;
        if (!chatId) {
          return;
        }
        const session = this.getSession(chatId);
        if (!session) return;
        await this.showConfirmation(ctx, chatId);
      });

      // Re-run
      telegramBot.action(/^rerun_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const { workflowId, campaignId } = parseIds(ctx.match[0]);
        const chatId = ctx.chat?.id;
        if (!chatId) {
          return;
        }

        const lastConfig = this.lastRunConfigMap.get(
          this.getLastRunKey(workflowId, campaignId),
        );
        if (!lastConfig) {
          this.replyMessage(
            ctx,
            "No previous run found. Please configure manually.",
          );
          return;
        }

        this.runSessionMap.set(chatId, {
          workflowId,
          campaignId,
          variables: { ...lastConfig.variables },
          encryptKey: lastConfig.encryptKey,
          createdAt: Date.now(),
        });

        await this.showConfirmation(ctx, chatId);
      });

      // Step 2a: Set variables
      telegramBot.action(/^set_variables_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const { workflowId } = parseIds(ctx.match[0]);
        const session = this.getSession(ctx.chat?.id);
        if (!session) {
          return;
        }

        const { listVariable } = await this.getWorkflowVariables(workflowId);
        this.showVariableList(ctx, listVariable, session);
      });

      // Step 2b: Skip variables
      telegramBot.action(/^skip_variables_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const { workflowId, campaignId } = parseIds(ctx.match[0]);
        this.showEncryptKeyOptions(ctx, workflowId, campaignId);
      });

      // Step 2c: Set all variables at once
      telegramBot.action(/^set_all_var_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const { workflowId } = parseIds(ctx.match[0]);
        const session = this.getSession(ctx.chat?.id);
        if (!session) {
          return;
        }

        const { listVariable } = await this.getWorkflowVariables(workflowId);
        const example = listVariable
          .map(
            (variable) =>
              `${variable.variable}=${variable.value || "your_value"}`,
          )
          .join("\n");

        session.awaitingInput = AWAITING_BATCH_VARIABLES;
        this.replyHTML(
          ctx,
          `Enter all variables, one per line:\n<code>${example}</code>`,
          [
            [
              backButton(
                TELEGRAM_BOT.ACTION_BACK_TO_VARLIST,
                session.workflowId,
                session.campaignId,
              ),
              cancelButton(session.workflowId, session.campaignId),
            ],
          ],
        );
      });

      // Step 2d: Set a specific variable
      telegramBot.action(/^set_a_var_.+_\d+_\d+$/, async (ctx) => {
        await ctx.deleteMessage();
        const withoutPrefix = ctx.match[0].replace(
          TELEGRAM_BOT.ACTION_SET_A_VARIABLE,
          "",
        );
        const variableName = withoutPrefix.split("_").slice(0, -2).join("_");

        const session = this.getSession(ctx.chat?.id);
        if (!session) {
          return;
        }

        session.awaitingInput = variableName;
        this.replyHTML(
          ctx,
          `Enter value for variable "<b>${variableName}</b>":`,
          [
            [
              backButton(
                TELEGRAM_BOT.ACTION_BACK_TO_VARLIST,
                session.workflowId,
                session.campaignId,
              ),
              cancelButton(session.workflowId, session.campaignId),
            ],
          ],
        );
      });

      // Next step -> encrypt key
      telegramBot.action(/^next_step_var_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const { workflowId, campaignId } = parseIds(ctx.match[0]);
        const session = this.getSession(ctx.chat?.id);
        if (session) {
          session.awaitingInput = undefined;
        }
        this.showEncryptKeyOptions(ctx, workflowId, campaignId);
      });

      // Step 3: Enter or skip encrypt key
      telegramBot.action(
        [
          /^enter_encrypt_key_campaign[\d_]+/,
          /^skip_encrypt_key_campaign[\d_]+/,
        ],
        async (ctx) => {
          await ctx.deleteMessage();
          const callbackData = ctx.match[0];
          const chatId = ctx.chat?.id;
          if (!chatId) {
            return;
          }

          const { workflowId, campaignId } = parseIds(callbackData);

          if (!this.getSession(chatId)) {
            this.runSessionMap.set(chatId, {
              workflowId,
              campaignId,
              variables: {},
              createdAt: Date.now(),
            });
          }

          if (callbackData.startsWith(TELEGRAM_BOT.ACTION_ENTER_ENCRYPT_KEY)) {
            this.runSessionMap.get(chatId)!.awaitingInput =
              AWAITING_ENCRYPT_KEY;
            ctx.reply("Enter your encrypt key:", {
              reply_markup: {
                inline_keyboard: [
                  [
                    backButton(
                      TELEGRAM_BOT.ACTION_BACK_TO_ENCRYPT,
                      workflowId,
                      campaignId,
                    ),
                    cancelButton(workflowId, campaignId),
                  ],
                ],
              },
            });
          } else {
            await this.showConfirmation(ctx, chatId);
          }
        },
      );

      // Step 4a: Confirm and run
      telegramBot.action(/^confirm_run_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const chatId = ctx.chat?.id;
        if (!chatId) {
          return;
        }

        const session = this.getSession(chatId);
        if (!session) {
          this.replyMessage(ctx, "Session expired. Please start again.");
          return;
        }

        const { workflowId, campaignId, encryptKey, variables } = session;

        const [workflow, errWf] = await workflowDB.getOneWorkflow(
          Number(workflowId),
        );
        const [campaignFound, errCamp] = await campaignDB.getOneCampaign(
          Number(campaignId),
        );

        if (errWf || errCamp) {
          this.replyMessage(
            ctx,
            "Cannot run this workflow. Error: " +
              (errWf?.message || errCamp?.message),
          );
          this.runSessionMap.delete(chatId);
          return;
        }

        if (workflow?.listVariable) {
          workflow.listVariable = workflow.listVariable.map((variable) =>
            variables[variable.variable] !== undefined
              ? { ...variable, value: variables[variable.variable] }
              : variable,
          );
        }

        this.lastRunConfigMap.set(this.getLastRunKey(workflowId, campaignId), {
          variables: { ...variables },
          encryptKey,
        });

        this.runSessionMap.delete(chatId);

        await this.runWorkflow(
          ctx,
          session,
          workflow?.name || "Unknown",
          campaignFound?.name || "Unknown",
          workflow?.listVariable,
        );
      });

      // Step 4b: Cancel
      telegramBot.action(/^cancel_run_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        if (ctx.chat?.id) {
          this.runSessionMap.delete(ctx.chat.id);
        }
        this.replyMessage(ctx, "Run cancelled.");
      });

      // Back navigation
      telegramBot.action(/^back_step1_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const { workflowId, campaignId } = parseIds(ctx.match[0]);
        const session = this.getSession(ctx.chat?.id);
        if (session) {
          session.awaitingInput = undefined;
        }
        await this.showStep1(ctx, workflowId, campaignId);
      });

      telegramBot.action(/^back_varlist_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const { workflowId } = parseIds(ctx.match[0]);
        const chatId = ctx.chat?.id;
        if (!chatId) {
          return;
        }
        const session = this.getSession(chatId);
        if (!session) {
          return;
        }
        session.awaitingInput = undefined;
        const { listVariable } = await this.getWorkflowVariables(workflowId);
        this.showVariableList(ctx, listVariable, session);
      });

      telegramBot.action(/^back_encrypt_[\d_]+$/, async (ctx) => {
        await ctx.deleteMessage();
        const { workflowId, campaignId } = parseIds(ctx.match[0]);
        const session = this.getSession(ctx.chat?.id);
        if (session) {
          session.awaitingInput = undefined;
        }
        await this.showEncryptKeyOptions(ctx, workflowId, campaignId);
      });

      // Text input handler
      telegramBot.on("text", async (ctx) => {
        const chatId = ctx.chat?.id;
        if (!chatId) {
          return;
        }

        const inputText = ctx.message.text;

        // Handle campaign search input
        const searchContext = this.campaignSearchMap.get(chatId);
        if (searchContext) {
          this.campaignSearchMap.delete(chatId);
          try {
            await ctx.deleteMessage();
          } catch {}
          await this.showCampaignList(
            ctx,
            1,
            searchContext.forAction,
            inputText,
          );
          return;
        }

        const session = this.getSession(chatId);
        if (!session?.awaitingInput) {
          // No active workflow session — hand off to free-text handler (agent chat)
          if (this.freeTextHandler) {
            try {
              await this.freeTextHandler({
                platformId: ChatPlatform.TELEGRAM,
                chatId: String(chatId),
                userId: String(ctx.from?.id || chatId),
                text: inputText,
                messageId: String(ctx.message.message_id),
              });
            } catch (err: any) {
              logEveryWhere({
                message: `[TelegramBot] Free-text handler error: ${err?.message}`,
              });
            }
          }
          return;
        }
        try {
          await ctx.deleteMessage();
        } catch {}

        if (session.awaitingInput === AWAITING_ENCRYPT_KEY) {
          session.encryptKey = inputText;
          session.awaitingInput = undefined;
          await this.showConfirmation(ctx, chatId);
        } else if (session.awaitingInput === AWAITING_BATCH_VARIABLES) {
          const lines = inputText
            .split("\n")
            .filter((line) => line.includes("="));
          const setVars: string[] = [];

          for (const line of lines) {
            const eqIndex = line.indexOf("=");
            const varName = line.slice(0, eqIndex).trim();
            const varValue = line.slice(eqIndex + 1).trim();
            if (varName) {
              session.variables[varName] = varValue;
              setVars.push(`<b>${varName}</b> = ${varValue}`);
            }
          }
          session.awaitingInput = undefined;

          if (setVars.length > 0) {
            this.replyHTML(ctx, `✅ Variables set:\n${setVars.join("\n")}`);
          } else {
            this.replyHTML(
              ctx,
              `⚠️ No valid variables found. Use format: <code>varName=value</code>`,
            );
          }

          const { listVariable } = await this.getWorkflowVariables(
            session.workflowId,
          );
          this.showVariableList(ctx, listVariable, session);
        } else {
          const variableName = session.awaitingInput;
          session.variables[variableName] = inputText;
          session.awaitingInput = undefined;

          this.replyHTML(
            ctx,
            `✅ Variable "<b>${variableName}</b>" set to "<b>${inputText}</b>"`,
          );

          const { listVariable } = await this.getWorkflowVariables(
            session.workflowId,
          );
          this.showVariableList(ctx, listVariable, session);
        }
      });

      // Stop command
      telegramBot.command(TELEGRAM_BOT.COMMAND_STOP_CAMPAIGN, this.stopLastRun);

      // Periodically clean expired sessions
      if (this.cleanupIntervalId) {
        clearInterval(this.cleanupIntervalId);
      }
      this.cleanupIntervalId = setInterval(
        this.cleanExpiredSessions,
        5 * 60 * 1000,
      );

      // Create and register the chat adapter before launch so it's ready when messages arrive
      const chatAdapter = createTelegramChatAdapter(telegramBot);
      agentChatBridge.registerAdapter(chatAdapter);
      this.setFreeTextHandler((message) => chatAdapter.receive(message));

      telegramBot
        .launch()
        .then(() => {
          logEveryWhere({ message: "Telegram bot is polling" });
        })
        .catch((err: any) =>
          logEveryWhere({
            message: `Telegram bot launch error: ${err?.message}`,
          }),
        );
    } catch (err: any) {
      logEveryWhere({ message: `startTelegramBot() error: ${err?.message}` });
    }
  };
}

export const telegramBotService = new TelegramBotService();
