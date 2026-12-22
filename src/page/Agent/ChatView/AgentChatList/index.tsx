import { useEffect, useRef, useState } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import {
  useTranslation,
  useGetListAgentProfileSortedByLastMessage,
  useGetOneAgentProfile,
} from "@/hook";
import { IAgentProfileListItem } from "@/electron/type";
import { ChatRole } from "@/electron/chatGateway/types";
import { actSaveSelectedAgentProfile } from "@/redux/agent";
import { sanitizeForDisplay } from "@/component/AgentChatView/util";
import { formatMessengerTime } from "@/service/util";
import ChatListSkeleton from "./ChatListSkeleton";
import { Wrapper } from "./style";

const PAGE_SIZE = 30;
const REFRESH_INTERVAL_MS = 4000;
const SCROLL_NEAR_BOTTOM_PX = 80;

const AgentChatList = (props: any) => {
  const { selectedAgentProfile, actSaveSelectedAgentProfile } = props;
  const { translate } = useTranslation();
  const { data, loading, getListAgentProfileSortedByLastMessage } =
    useGetListAgentProfileSortedByLastMessage();
  const { getOneAgentProfile, data: fetchedAgentProfile } =
    useGetOneAgentProfile();

  const [items, setItems] = useState<IAgentProfileListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalData, setTotalData] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const wasLoadingRef = useRef(false);
  const requestModeRef = useRef<"replace" | "append">("replace");

  useEffect(() => {
    requestModeRef.current = "replace";
    getListAgentProfileSortedByLastMessage(1, PAGE_SIZE);
  }, []);

  useEffect(() => {
    const intervalId = setInterval(() => {
      requestModeRef.current = "replace";
      getListAgentProfileSortedByLastMessage(
        1,
        Math.max(items.length, PAGE_SIZE),
      );
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(intervalId);
  }, [items.length]);

  useEffect(() => {
    if (!data) {
      return;
    }
    setHasLoaded(true);
    setTotalData(data.totalData);
    if (requestModeRef.current === "append") {
      setItems((previous) => [...previous, ...data.data]);
      setPage(data.page);
    } else {
      setItems(data.data);
      setPage(Math.max(1, Math.ceil(data.data.length / PAGE_SIZE)));
    }
  }, [data]);

  useEffect(() => {
    if (wasLoadingRef.current && !loading) {
      setHasLoaded(true);
    }
    wasLoadingRef.current = loading;
  }, [loading]);

  useEffect(() => {
    if (fetchedAgentProfile) {
      actSaveSelectedAgentProfile(fetchedAgentProfile);
    }
  }, [fetchedAgentProfile]);

  const hasMore = items.length < totalData;

  const onScroll = (event: React.UIEvent<HTMLDivElement>) => {
    if (loading || !hasMore) {
      return;
    }
    const target = event.currentTarget;
    const distanceToBottom =
      target.scrollHeight - target.scrollTop - target.clientHeight;
    if (distanceToBottom > SCROLL_NEAR_BOTTOM_PX) {
      return;
    }
    requestModeRef.current = "append";
    getListAgentProfileSortedByLastMessage(page + 1, PAGE_SIZE);
  };

  const onSelectProfile = (profile: IAgentProfileListItem) => {
    if (profile.id === selectedAgentProfile?.id) {
      return;
    }

    getOneAgentProfile(profile.id);
  };

  return (
    <Wrapper onScroll={onScroll}>
      {!hasLoaded && <ChatListSkeleton />}

      {items.map((profile) => {
        const lastMessage = profile.lastMessage;
        const isUserMessage =
          (lastMessage?.role || "").toLowerCase() === ChatRole.HUMAN;
        const { text: previewText } = lastMessage
          ? sanitizeForDisplay(lastMessage.content, isUserMessage)
          : { text: "" };
        const isActive = profile.id === selectedAgentProfile?.id;

        return (
          <div
            key={profile.id}
            className={`agent-item ${isActive ? "active" : ""}`}
            onClick={() => onSelectProfile(profile)}
          >
            <div className="agent-item__body">
              <div className="agent-item__row">
                <span className="agent-item__name-group">
                  <span className="agent-item__name">{profile.name}</span>
                  {profile.isMainAgent && (
                    <span className="agent-item__main-dot" />
                  )}
                </span>
                {lastMessage && (
                  <span className="agent-item__time">
                    {formatMessengerTime(lastMessage.timestamp)}
                  </span>
                )}
              </div>
              <div className="agent-item__preview">
                {previewText ||
                  profile.description ||
                  translate("agent.chatList.noMessages")}
              </div>
            </div>
          </div>
        );
      })}
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    selectedAgentProfile: state?.Agent?.selectedAgentProfile || null,
  }),
  { actSaveSelectedAgentProfile },
)(AgentChatList);
