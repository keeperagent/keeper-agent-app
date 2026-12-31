import { MESSAGE } from "@/electron/constant";
import { AGENT_CHAT_ID, chatHistoryDB } from "@/electron/database/chatHistory";
import type { IpcChatHistoryLoadPayload } from "@/electron/ipcTypes";
import { onIpc } from "./helpers";

const DEFAULT_HISTORY_PAGE_SIZE = 40;

export const chatHistoryController = () => {
  onIpc<IpcChatHistoryLoadPayload>(
    MESSAGE.CHAT_HISTORY_LOAD,
    MESSAGE.CHAT_HISTORY_LOAD_RES,
    async (event, payload) => {
      const { topicId, limit, before, requestId } = payload;
      const pageSize = limit || DEFAULT_HISTORY_PAGE_SIZE;
      // one extra row tells whether an older page exists
      const [rows, err] = await chatHistoryDB.getRecentMessages(
        pageSize + 1,
        AGENT_CHAT_ID,
        null,
        before,
        topicId,
      );
      const hasMore = rows.length > pageSize;
      // rows are oldest first: the extra one is the oldest
      const data = hasMore ? rows.slice(rows.length - pageSize) : rows;
      event.reply(MESSAGE.CHAT_HISTORY_LOAD_RES, {
        data,
        hasMore,
        requestId,
        error: err?.message,
      });
    },
  );
};
