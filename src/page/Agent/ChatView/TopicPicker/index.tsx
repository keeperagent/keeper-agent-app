import { useState } from "react";
import { Popover } from "antd";
import { DownOutlined } from "@ant-design/icons";
import { useTranslation } from "@/hook";
import NewTopicButton from "../NewTopicButton";
import TopicPanel from "../TopicPanel";
import type { IAgentTopic } from "../useAgentTopic";
import { PanelWrapper, Wrapper } from "./style";

type IProps = {
  agentTopic: IAgentTopic;
};

const TopicPicker = (props: IProps) => {
  const { agentTopic } = props;
  const { translate } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Wrapper>
      <Popover
        trigger="click"
        placement="bottomRight"
        arrow={false}
        styles={{ container: { padding: 0 } }}
        open={isOpen}
        onOpenChange={setIsOpen}
        content={
          <PanelWrapper>
            <TopicPanel
              agentTopic={agentTopic}
              onAfterOpen={() => setIsOpen(false)}
            />
          </PanelWrapper>
        }
        destroyOnHidden
      >
        <button type="button" className="picker">
          <span className="picker-title">
            {agentTopic.openTopic?.title || translate("agent.topic.new")}
          </span>
          <DownOutlined className="arrow" />
        </button>
      </Popover>

      <NewTopicButton onClick={agentTopic.onNewTopic} />
    </Wrapper>
  );
};

export default TopicPicker;
