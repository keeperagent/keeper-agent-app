import { Tooltip } from "antd";
import { PlusIcon } from "@/component/Icon";
import { useTranslation } from "@/hook";
import { Wrapper } from "./style";

type IProps = {
  onClick: () => void;
};

const NewTopicButton = (props: IProps) => {
  const { onClick } = props;
  const { translate } = useTranslation();

  const onClickButton = (event: React.MouseEvent) => {
    event.stopPropagation();
    onClick();
  };

  return (
    <Tooltip title={translate("agent.topic.new")}>
      <Wrapper
        type="button"
        className="new-topic-button"
        onClick={onClickButton}
        aria-label={translate("agent.topic.new")}
      >
        <PlusIcon width={10} height={10} color="currentColor" />
      </Wrapper>
    </Tooltip>
  );
};

export default NewTopicButton;
