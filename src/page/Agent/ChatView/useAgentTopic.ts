import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import {
  useChatTopicChange,
  useDeleteChatTopic,
  useGetListChatTopic,
  useRenameChatTopic,
} from "@/hook";
import { IChatTopic } from "@/electron/type";
import { actOpenNewChat, actOpenTopic, getOpenChat } from "@/redux/agent";

const NEWEST_TOPIC_COUNT = 5;

const useAgentTopic = () => {
  const dispatch = useDispatch();
  const agentProfileId: number | null = useSelector(
    (state: RootState) => state?.Agent?.selectedAgentProfile?.id || null,
  );
  const openChat = useSelector((state: RootState) => getOpenChat(state?.Agent));
  const openTopicId = openChat?.topicId || null;
  const { data, error, errorProfileId, getListChatTopic } =
    useGetListChatTopic();
  const { renameChatTopic } = useRenameChatTopic();
  const { deleteChatTopic } = useDeleteChatTopic();
  const topicList = data?.agentProfileId === agentProfileId ? data : null;

  const loadTopic = () => {
    if (agentProfileId) {
      getListChatTopic({
        agentProfileId,
        pageSize: NEWEST_TOPIC_COUNT,
        openTopicId,
      });
    }
  };

  useEffect(() => {
    loadTopic();
  }, [agentProfileId, openTopicId]);

  useChatTopicChange(agentProfileId, loadTopic);

  const onOpenTopic = (topic: IChatTopic) => {
    dispatch(actOpenTopic(topic));
  };

  const openNewChat = () => {
    if (agentProfileId) {
      dispatch(
        actOpenNewChat({ agentProfileId, key: `new:${crypto.randomUUID()}` }),
      );
    }
  };

  const onNewTopic = () => {
    if (openChat && !openTopicId) {
      return;
    }
    openNewChat();
  };

  useEffect(() => {
    if (!topicList) {
      if (error && errorProfileId === agentProfileId && !openChat) {
        openNewChat();
      }
      return;
    }
    const isDeleted =
      Boolean(openTopicId) &&
      topicList.openTopicId === openTopicId &&
      !topicList.openTopic;
    if (openChat && !isDeleted) {
      return;
    }
    const newestTopic = topicList.data[0];
    if (newestTopic) {
      onOpenTopic(newestTopic);
    } else {
      openNewChat();
    }
  }, [topicList, error, errorProfileId, openChat]);

  const runningTopicId = topicList?.runningTopicId || null;

  return {
    agentProfileId,
    openChat,
    openTopicId,
    listTopic: topicList?.data || [],
    totalTopic: topicList?.totalData || 0,
    openTopic: topicList?.openTopic || null,
    isOtherTopicRunning:
      Boolean(runningTopicId) && runningTopicId !== openTopicId,
    onOpenTopic,
    onNewTopic,
    onRenameTopic: renameChatTopic,
    onDeleteTopic: deleteChatTopic,
  };
};

type IAgentTopic = ReturnType<typeof useAgentTopic>;

export { useAgentTopic };
export type { IAgentTopic };
