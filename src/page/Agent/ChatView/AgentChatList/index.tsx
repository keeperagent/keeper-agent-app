import { Fragment, useEffect, useRef, useState } from "react";
import { connect } from "react-redux";
import { Empty, Input } from "antd";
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
import StatsLine from "./StatsLine";
import TopicList from "./TopicList";
import NewTopicButton from "../NewTopicButton";
import TopicPanel from "../TopicPanel";
import PlainMarkdown from "./PlainMarkdown";
import { Wrapper } from "./style";

const PAGE_SIZE = 30;
const REFRESH_INTERVAL_MS = 4000;
const SCROLL_NEAR_BOTTOM_PX = 80;
const MAX_AGENT_WITHOUT_SEARCH = 8;
const SEARCH_DELAY_MS = 200;

const AgentChatList = (props: any) => {
  const { selectedAgentProfile, actSaveSelectedAgentProfile, agentTopic } =
    props;
  const { translate } = useTranslation();
  const { data, loading, getListAgentProfileSortedByLastMessage } =
    useGetListAgentProfileSortedByLastMessage();
  const { getOneAgentProfile, data: fetchedAgentProfile } =
    useGetOneAgentProfile();

  const [items, setItems] = useState<IAgentProfileListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalData, setTotalData] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [hasSearch, setHasSearch] = useState(false);
  const [isAllTopicShown, setAllTopicShown] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const isFirstSearchRef = useRef(true);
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
        searchText,
      );
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(intervalId);
  }, [items.length, searchText]);

  useEffect(() => {
    if (isFirstSearchRef.current) {
      isFirstSearchRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      requestModeRef.current = "replace";
      listRef.current?.scrollTo({ top: 0 });
      getListAgentProfileSortedByLastMessage(1, PAGE_SIZE, searchText);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    if (totalData > MAX_AGENT_WITHOUT_SEARCH) {
      setHasSearch(true);
    }
  }, [totalData]);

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
    getListAgentProfileSortedByLastMessage(page + 1, PAGE_SIZE, searchText);
  };

  const onSelectProfile = (profile: IAgentProfileListItem) => {
    if (profile.id === selectedAgentProfile?.id) {
      return;
    }

    getOneAgentProfile(profile.id);
  };

  if (isAllTopicShown) {
    return (
      <TopicPanel
        key={agentTopic.agentProfileId}
        agentTopic={agentTopic}
        agentName={selectedAgentProfile?.name}
        onBack={() => setAllTopicShown(false)}
      />
    );
  }

  return (
    <Wrapper>
      {hasSearch && (
        <Input
          size="medium"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder={translate("button.search")}
          allowClear
          className="custom-input search-box"
        />
      )}

      <div className="agent-list" ref={listRef} onScroll={onScroll}>
        {!hasLoaded && <ChatListSkeleton />}

        {hasLoaded && items.length === 0 && searchText && (
          <Empty description={translate("agent.noAgentFound")} />
        )}

        {items.map((profile) => {
          const lastMessage = profile.lastMessage;
          const isUserMessage =
            (lastMessage?.role || "").toLowerCase() === ChatRole.HUMAN;
          const { text: previewText } = lastMessage
            ? sanitizeForDisplay(lastMessage.content, isUserMessage)
            : { text: "" };
          const preview =
            previewText && !isUserMessage ? (
              <PlainMarkdown content={previewText} />
            ) : (
              previewText
            );
          const isActive = profile.id === selectedAgentProfile?.id;
          const hasTopic = isActive && agentTopic.totalTopic > 0;

          return (
            <Fragment key={profile.id}>
              <div
                className={`agent-item ${isActive ? "active" : ""} ${hasTopic ? "has-topic" : ""}`}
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
                    {!hasTopic && lastMessage && (
                      <span className="agent-item__time">
                        {formatMessengerTime(lastMessage.timestamp)}
                      </span>
                    )}
                    {hasTopic && (
                      <NewTopicButton onClick={agentTopic.onNewTopic} />
                    )}
                  </div>
                  {!hasTopic && (
                    <div className="agent-item__preview">
                      {preview ||
                        profile.description ||
                        translate("agent.chatList.noMessages")}
                    </div>
                  )}
                  <StatsLine isActive={isActive} />
                </div>
              </div>
              {isActive && (
                <TopicList
                  agentTopic={agentTopic}
                  onViewAll={() => setAllTopicShown(true)}
                />
              )}
            </Fragment>
          );
        })}
      </div>
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    selectedAgentProfile: state?.Agent?.selectedAgentProfile || null,
  }),
  { actSaveSelectedAgentProfile },
)(AgentChatList);
