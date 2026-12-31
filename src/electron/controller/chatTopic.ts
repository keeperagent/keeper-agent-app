import { MESSAGE } from "@/electron/constant";
import { agentChatBridge } from "@/electron/chatGateway/bridge";
import { chatTopicDB } from "@/electron/database/chatTopic";
import type {
  IpcGetListChatTopicPayload,
  IpcIdPayload,
  IpcRenameChatTopicPayload,
} from "@/electron/ipcTypes";
import { sendToRenderer } from "@/electron/main";
import type { IChatTopic, IChatTopicList } from "@/electron/type";
import { onIpc } from "./helpers";

const DEFAULT_PAGE_SIZE = 30;

// the lists of topics on the screen load again
export const notifyTopicChanged = (agentProfileId: number | null): void => {
  sendToRenderer(MESSAGE.CHAT_TOPIC_CHANGED, { agentProfileId });
};

const getTopicOrFail = async (id: number): Promise<IChatTopic> => {
  const [topic, err] = await chatTopicDB.getOneTopic(id);
  if (err || !topic) {
    throw err || new Error("This topic does not exist any more");
  }
  return topic;
};

export const chatTopicController = () => {
  onIpc<IpcGetListChatTopicPayload>(
    MESSAGE.GET_LIST_CHAT_TOPIC,
    MESSAGE.GET_LIST_CHAT_TOPIC_RES,
    async (event, payload) => {
      const { agentProfileId, searchText, openTopicId, requestId } = payload;
      const page = payload.page || 1;
      const [list, err] = await chatTopicDB.getListTopic({
        agentProfileId,
        page,
        pageSize: payload.pageSize || DEFAULT_PAGE_SIZE,
        searchText,
      });
      if (err) {
        throw err;
      }

      let openTopic: IChatTopic | null = null;
      if (openTopicId) {
        const [topic, topicErr] = await chatTopicDB.getOneTopic(openTopicId);
        if (topicErr) {
          throw topicErr;
        }
        openTopic = topic?.agentProfileId === agentProfileId ? topic : null;
      }

      const runningTopicId = agentChatBridge.getRunningTopicId(agentProfileId);
      const addStatus = (topic: IChatTopic): IChatTopic => ({
        ...topic,
        isRunning: topic.id === runningTopicId,
      });
      const data: IChatTopicList = {
        agentProfileId,
        data: list.data.map(addStatus),
        totalData: list.totalData,
        page,
        openTopicId: openTopicId || null,
        openTopic: openTopic && addStatus(openTopic),
        runningTopicId,
      };
      event.reply(MESSAGE.GET_LIST_CHAT_TOPIC_RES, { data, requestId });
    },
  );

  onIpc<IpcRenameChatTopicPayload>(
    MESSAGE.RENAME_CHAT_TOPIC,
    MESSAGE.RENAME_CHAT_TOPIC_RES,
    async (event, payload) => {
      const topic = await getTopicOrFail(payload.id);
      const err = await chatTopicDB.renameTopic(topic.id, payload.title || "");
      if (err) {
        throw err;
      }
      event.reply(MESSAGE.RENAME_CHAT_TOPIC_RES, { data: { id: topic.id } });
      notifyTopicChanged(topic.agentProfileId);
    },
  );

  onIpc<IpcIdPayload>(
    MESSAGE.DELETE_CHAT_TOPIC,
    MESSAGE.DELETE_CHAT_TOPIC_RES,
    async (event, payload) => {
      const topic = await getTopicOrFail(payload.id);
      const { id, agentProfileId } = topic;
      if (agentChatBridge.getRunningTopicId(agentProfileId) === id) {
        throw new Error(
          "The agent is working in this topic. Stop it first, then delete the topic.",
        );
      }

      agentChatBridge.closeTopic(id);
      const err = await chatTopicDB.deleteTopic(id);
      if (err) {
        throw err;
      }
      event.reply(MESSAGE.DELETE_CHAT_TOPIC_RES, {
        data: { id, agentProfileId },
      });
      notifyTopicChanged(agentProfileId);
    },
  );
};
