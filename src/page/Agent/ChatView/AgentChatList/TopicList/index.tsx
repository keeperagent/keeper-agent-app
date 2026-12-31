import { useTranslation } from "@/hook";
import TopicItem from "../../TopicItem";
import type { IAgentTopic } from "../../useAgentTopic";
import { Wrapper } from "./style";

type IProps = {
  agentTopic: IAgentTopic;
  onViewAll: () => void;
};

const TopicList = (props: IProps) => {
  const { agentTopic, onViewAll } = props;
  const { listTopic, totalTopic, openTopic, openTopicId } = agentTopic;
  const { translate } = useTranslation();

  const isOpenTopicInList = listTopic.some((topic) => topic.id === openTopicId);
  const listShownTopic =
    openTopic && !isOpenTopicInList ? [...listTopic, openTopic] : listTopic;

  if (totalTopic === 0) {
    return null;
  }

  return (
    <Wrapper>
      {listShownTopic.map((topic) => (
        <TopicItem
          key={topic.id}
          topic={topic}
          isOpen={topic.id === openTopicId}
          onOpen={agentTopic.onOpenTopic}
          onRename={agentTopic.onRenameTopic}
          onDelete={agentTopic.onDeleteTopic}
        />
      ))}

      {totalTopic > listTopic.length && (
        <button type="button" className="view-all" onClick={onViewAll}>
          {translate("agent.topic.viewAll").replace(
            "{count}",
            String(totalTopic),
          )}
        </button>
      )}
    </Wrapper>
  );
};

export default TopicList;
