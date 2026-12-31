import { col, fn, Op } from "sequelize";
import { redactSecrets } from "@/electron/service/secretGuard";
import { logEveryWhere } from "@/electron/service/util";
import { ChatRole, IChatMessage } from "@/electron/chatGateway/types";
import { ChatHistoryModel } from "./index";

const RECENT_MESSAGES_LIMIT = 40;
export const AGENT_CHAT_ID = "KEEPER";

export const getWorkflowAgentChatId = (workflowId: number): string =>
  `workflow:${workflowId}`;

class ChatHistoryDB {
  async saveMessage(
    msg: IChatMessage & { agentProfileId?: number | null },
  ): Promise<[IChatMessage | null, Error | null]> {
    try {
      const content =
        msg.role === ChatRole.HUMAN
          ? redactSecrets(msg.content).text
          : msg.content;
      const data = await ChatHistoryModel.create({
        ...msg,
        content,
      });
      return [data.toJSON() as IChatMessage, null];
    } catch (err: any) {
      logEveryWhere({
        message: `ChatHistoryDB.saveMessage error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async getRecentMessages(
    limit = RECENT_MESSAGES_LIMIT,
    platformChatId: string,
    agentProfileId?: number | null,
    before?: { timestamp: number; id: number } | null,
    topicId?: number | null,
  ): Promise<[IChatMessage[], Error | null]> {
    try {
      const where: Record<string, any> = {
        isSummary: false,
        platformChatId,
      };
      if (agentProfileId != null) {
        where.agentProfileId = agentProfileId;
      }
      if (topicId) {
        where.topicId = topicId;
      }
      if (before) {
        where[Op.or as any] = [
          { timestamp: { [Op.lt]: before.timestamp } },
          { timestamp: before.timestamp, id: { [Op.lt]: before.id } },
        ];
      }
      const rows = await ChatHistoryModel.findAll({
        where,
        order: [
          ["timestamp", "DESC"],
          ["id", "DESC"],
        ],
        limit,
        raw: true,
      });
      return [(rows as any[]).reverse() as IChatMessage[], null];
    } catch (err: any) {
      logEveryWhere({
        message: `ChatHistoryDB.getRecentMessages error: ${err?.message}`,
      });
      return [[], err];
    }
  }

  async getLastMessagePerAgentProfile(
    platformChatId: string,
  ): Promise<
    [
      Record<number, { content: string; timestamp: number; role: string }>,
      Error | null,
    ]
  > {
    try {
      const listLastId = (await ChatHistoryModel.findAll({
        attributes: [[fn("MAX", col("id")), "id"]],
        where: {
          isSummary: false,
          platformChatId,
          agentProfileId: { [Op.ne]: null },
        },
        group: ["agentProfileId"],
        raw: true,
      })) as any[];
      const rows = await ChatHistoryModel.findAll({
        where: { id: listLastId.map(({ id }) => id) },
        raw: true,
      });

      const lastMessageByAgentProfileId: Record<
        number,
        { content: string; timestamp: number; role: string }
      > = {};
      (rows as any[]).forEach((row) => {
        lastMessageByAgentProfileId[row.agentProfileId] = {
          content: row.content,
          timestamp: row.timestamp,
          role: row.role,
        };
      });

      return [lastMessageByAgentProfileId, null];
    } catch (err: any) {
      logEveryWhere({
        message: `ChatHistoryDB.getLastMessagePerAgentProfile error: ${err?.message}`,
      });
      return [{}, err];
    }
  }

  // the summary covers the messages up to "summaryUpTo"
  async getSummary(
    topicId: number,
  ): Promise<[IChatMessage | null, Error | null]> {
    try {
      const row = await ChatHistoryModel.findOne({
        where: { topicId, isSummary: true },
        order: [["id", "DESC"]],
        raw: true,
      });
      return [row as unknown as IChatMessage | null, null];
    } catch (err: any) {
      logEveryWhere({
        message: `ChatHistoryDB.getSummary error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  // the messages between two ids, oldest first. With a limit: the newest ones
  async getTopicMessages(
    topicId: number,
    range: { afterId?: number; beforeId?: number; limit?: number },
  ): Promise<[IChatMessage[], Error | null]> {
    try {
      const { afterId = 0, beforeId, limit } = range;
      const rows = await ChatHistoryModel.findAll({
        where: {
          topicId,
          isSummary: false,
          id: {
            [Op.gt]: afterId,
            ...(Boolean(beforeId) && { [Op.lt]: beforeId }),
          },
        },
        order: [["id", "DESC"]],
        limit,
        raw: true,
      });
      return [(rows as any[]).reverse() as IChatMessage[], null];
    } catch (err: any) {
      logEveryWhere({
        message: `ChatHistoryDB.getTopicMessages error: ${err?.message}`,
      });
      return [[], err];
    }
  }

  async getListUserText(topicId: number): Promise<[string[], Error | null]> {
    try {
      const rows = (await ChatHistoryModel.findAll({
        attributes: ["content"],
        where: { topicId, role: ChatRole.HUMAN },
        raw: true,
      })) as any[];
      return [rows.map((row) => row.content), null];
    } catch (err: any) {
      logEveryWhere({
        message: `ChatHistoryDB.getListUserText error: ${err?.message}`,
      });
      return [[], err];
    }
  }

  // @summaryUpTo: the id of the last message in the summary
  async saveSummary(
    topicId: number,
    content: string,
    summaryUpTo: number,
    agentProfileId: number | null,
  ): Promise<Error | null> {
    try {
      const data = await ChatHistoryModel.create({
        role: ChatRole.SUMMARY,
        content,
        isSummary: true,
        summaryUpTo,
        timestamp: Date.now(),
        platformChatId: AGENT_CHAT_ID,
        topicId,
        agentProfileId,
      });
      await ChatHistoryModel.destroy({
        where: {
          topicId,
          isSummary: true,
          id: { [Op.ne]: (data.toJSON() as IChatMessage).id! },
        },
      });
      return null;
    } catch (err: any) {
      logEveryWhere({
        message: `ChatHistoryDB.saveSummary error: ${err?.message}`,
      });
      return err;
    }
  }

  async clearHistory(
    platformChatId: string,
    agentProfileId?: number | null,
  ): Promise<[number | null, Error | null]> {
    try {
      const where: Record<string, any> = { platformChatId };
      if (agentProfileId != null) {
        where.agentProfileId = agentProfileId;
      }
      const count = await ChatHistoryModel.destroy({ where });
      return [count, null];
    } catch (err: any) {
      logEveryWhere({
        message: `ChatHistoryDB.clearHistory error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async updateRunCompletion(
    id: number,
    data: {
      toolCallSequence: string | null;
      todoTemplate: string | null;
      runOutcome: string | null;
    },
  ): Promise<void> {
    try {
      await ChatHistoryModel.update(data, { where: { id } });
    } catch (err: any) {
      logEveryWhere({
        message: `ChatHistoryDB.updateRunCompletion error: ${err?.message}`,
      });
    }
  }
}

export const chatHistoryDB = new ChatHistoryDB();
