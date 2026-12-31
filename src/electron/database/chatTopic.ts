import { Op } from "sequelize";
import { redactSecrets } from "@/electron/service/secretGuard";
import { logEveryWhere } from "@/electron/service/util";
import { IChatTopic, IChatTopicContext } from "@/electron/type";
import { ChatHistoryModel, ChatTopicModel } from "./index";

const MAX_TITLE_LENGTH = 50;

const parseContext = (text: string | null): IChatTopicContext | null => {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
};

const formatTopic = (row: any): IChatTopic => ({
  ...row,
  isTitleEdited: Boolean(row.isTitleEdited),
  context: parseContext(row.context),
});

// "Check   my SOL risk\nplease" → "Check my SOL risk please", max 50 letters
const createTitle = (text: string): string => {
  const cleanText = redactSecrets(text).text.trim().replace(/\s+/g, " ");
  return Array.from(cleanText).slice(0, MAX_TITLE_LENGTH).join("").trim();
};

class ChatTopicDB {
  // @searchText: part of the title
  async getListTopic({
    agentProfileId,
    page,
    pageSize,
    searchText,
  }: {
    agentProfileId: number;
    page: number;
    pageSize: number;
    searchText?: string;
  }): Promise<[{ data: IChatTopic[]; totalData: number }, Error | null]> {
    try {
      const where: any = { agentProfileId };
      if (searchText) {
        where.title = { [Op.like]: `%${searchText}%` };
      }
      const { rows, count } = await ChatTopicModel.findAndCountAll({
        where,
        order: [
          ["lastMessageAt", "DESC"],
          ["id", "DESC"],
        ],
        limit: pageSize,
        offset: (page - 1) * pageSize,
        raw: true,
      });
      return [{ data: rows.map(formatTopic), totalData: count }, null];
    } catch (err: any) {
      logEveryWhere({ message: `getListTopic() error: ${err?.message}` });
      return [{ data: [], totalData: 0 }, err];
    }
  }

  async getOneTopic(id: number): Promise<[IChatTopic | null, Error | null]> {
    try {
      const row = await ChatTopicModel.findOne({ where: { id }, raw: true });
      return [row ? formatTopic(row) : null, null];
    } catch (err: any) {
      logEveryWhere({ message: `getOneTopic() error: ${err?.message}` });
      return [null, err];
    }
  }

  async createTopic(
    agentProfileId: number,
    firstMessage: string,
  ): Promise<[IChatTopic | null, Error | null]> {
    try {
      const now = Date.now();
      const row = await ChatTopicModel.create({
        agentProfileId,
        title: createTitle(firstMessage),
        lastMessageAt: now,
        createdAt: now,
      });
      return [formatTopic(row.toJSON()), null];
    } catch (err: any) {
      logEveryWhere({ message: `createTopic() error: ${err?.message}` });
      return [null, err];
    }
  }

  async renameTopic(id: number, title: string): Promise<Error | null> {
    const newTitle = createTitle(title);
    if (!newTitle) {
      return new Error("The topic name is empty");
    }
    return this.updateTopic(id, { title: newTitle, isTitleEdited: true });
  }

  // a new message was saved
  async updateActivity(
    id: number,
    lastMessageAt: number,
    context?: IChatTopicContext,
  ): Promise<Error | null> {
    return this.updateTopic(id, {
      lastMessageAt,
      ...(context && { context: JSON.stringify(context) }),
    });
  }

  async updateLearnedUpTo(
    id: number,
    learnedUpTo: number,
  ): Promise<Error | null> {
    return this.updateTopic(id, { learnedUpTo });
  }

  private async updateTopic(
    id: number,
    data: Record<string, unknown>,
  ): Promise<Error | null> {
    try {
      await ChatTopicModel.update(data, { where: { id } });
      return null;
    } catch (err: any) {
      logEveryWhere({ message: `updateTopic() error: ${err?.message}` });
      return err;
    }
  }

  // the messages and the summary are deleted too
  async deleteTopic(id: number): Promise<Error | null> {
    try {
      await ChatHistoryModel.destroy({ where: { topicId: id } });
      await ChatTopicModel.destroy({ where: { id } });
      return null;
    } catch (err: any) {
      logEveryWhere({ message: `deleteTopic() error: ${err?.message}` });
      return err;
    }
  }

  async deleteTopicOfAgents(listAgentProfileId: number[]): Promise<void> {
    const where = { agentProfileId: listAgentProfileId };
    await ChatHistoryModel.destroy({ where });
    await ChatTopicModel.destroy({ where });
  }
}

export const chatTopicDB = new ChatTopicDB();
