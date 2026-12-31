import { Fragment, useEffect, useRef, useState } from "react";
import dayjs from "dayjs";
import { Empty, Input } from "antd";
import { BackIcon } from "@/component/Icon";
import { IChatTopic } from "@/electron/type";
import {
  useChatTopicChange,
  useGetListChatTopic,
  useTranslation,
} from "@/hook";
import NewTopicButton from "../NewTopicButton";
import TopicItem from "../TopicItem";
import type { IAgentTopic } from "../useAgentTopic";
import { Wrapper } from "./style";

const PAGE_SIZE = 30;
const SCROLL_NEAR_BOTTOM_PX = 80;
const SEARCH_DELAY_MS = 200;

const MAX_TOPIC_WITHOUT_SEARCH = 5;

// "Today", "Yesterday", "Last 7 days", then the month: "December 2026"
const getDateGroup = (
  timestamp: number,
  translate: (key: string) => string,
): string => {
  const today = dayjs().startOf("day");
  if (timestamp >= today.valueOf()) {
    return translate("agent.chat.today");
  }
  if (timestamp >= today.subtract(1, "day").valueOf()) {
    return translate("agent.chat.yesterday");
  }
  if (timestamp >= today.subtract(7, "day").valueOf()) {
    return translate("agent.topic.last7Days");
  }
  return dayjs(timestamp).format("MMMM YYYY");
};

type IProps = {
  agentTopic: IAgentTopic;
  agentName?: string;
  onBack?: () => void;
  onAfterOpen?: () => void;
};

const TopicPanel = (props: IProps) => {
  const { agentTopic, agentName, onBack, onAfterOpen } = props;
  const { agentProfileId, openTopicId } = agentTopic;
  const { translate } = useTranslation();
  const { data, loading, getListChatTopic } = useGetListChatTopic();
  const [items, setItems] = useState<IChatTopic[]>([]);
  const [searchText, setSearchText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const isFirstSearchRef = useRef(true);

  const loadPage = (page: number, pageSize: number) => {
    if (agentProfileId) {
      getListChatTopic({ agentProfileId, page, pageSize, searchText });
    }
  };

  useEffect(() => {
    loadPage(1, PAGE_SIZE);
  }, []);

  useEffect(() => {
    if (isFirstSearchRef.current) {
      isFirstSearchRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      listRef.current?.scrollTo({ top: 0 });
      loadPage(1, PAGE_SIZE);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  useChatTopicChange(agentProfileId, () =>
    loadPage(1, Math.max(items.length, PAGE_SIZE)),
  );

  useEffect(() => {
    if (!data) {
      return;
    }
    if (data.page === 1) {
      setItems(data.data);
      return;
    }
    setItems((previous) => {
      const listShownId = previous.map((topic) => topic.id);
      return [
        ...previous,
        ...data.data.filter((topic) => !listShownId.includes(topic.id)),
      ];
    });
  }, [data]);

  const onScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
    const hasMore = items.length < (data?.totalData || 0);
    if (
      loading ||
      !hasMore ||
      scrollHeight - scrollTop - clientHeight > SCROLL_NEAR_BOTTOM_PX
    ) {
      return;
    }
    loadPage(Math.floor(items.length / PAGE_SIZE) + 1, PAGE_SIZE);
  };

  const onOpen = (topic: IChatTopic) => {
    agentTopic.onOpenTopic(topic);
    onAfterOpen?.();
  };

  const renderTopic = (topic: IChatTopic, index: number) => {
    const group = getDateGroup(topic.lastMessageAt, translate);
    const previousTopic = items[index - 1];
    const isNewGroup =
      !previousTopic ||
      getDateGroup(previousTopic.lastMessageAt, translate) !== group;

    return (
      <Fragment key={topic.id}>
        {isNewGroup && <div className="date-group">{group}</div>}
        <TopicItem
          topic={topic}
          isOpen={topic.id === openTopicId}
          isYearHidden
          onOpen={onOpen}
          onRename={agentTopic.onRenameTopic}
          onDelete={agentTopic.onDeleteTopic}
        />
      </Fragment>
    );
  };

  return (
    <Wrapper>
      {onBack && (
        <div className="header">
          <button
            type="button"
            className="icon-button"
            onClick={onBack}
            aria-label={translate("back")}
          >
            <BackIcon width={18} height={18} color="currentColor" />
          </button>
          <span className="header-title">{agentName}</span>
          <NewTopicButton onClick={agentTopic.onNewTopic} />
        </div>
      )}

      {(agentTopic.totalTopic > MAX_TOPIC_WITHOUT_SEARCH || searchText) && (
        <Input
          size="medium"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder={translate("button.search")}
          allowClear
          className="custom-input search-box"
        />
      )}

      <div className="topic-list" ref={listRef} onScroll={onScroll}>
        {data && items.length === 0 && (
          <Empty description={translate("agent.topic.notFound")} />
        )}
        {items.map(renderTopic)}
      </div>
    </Wrapper>
  );
};

export default TopicPanel;
