import { useState } from "react";
import { Dropdown, Input, MenuProps, Popconfirm } from "antd";
import { IChatTopic } from "@/electron/type";
import { EditIcon, MoreIcon, TrashIcon } from "@/component/Icon";
import { useTranslation } from "@/hook";
import { formatMessengerTime } from "@/service/util";
import { MenuPopupWrapper, Wrapper } from "./style";

const MAX_TITLE_LENGTH = 50;
const ICON_PROPS = { width: 10, height: 10, color: "currentColor" };

type IProps = {
  topic: IChatTopic;
  isOpen: boolean;
  isYearHidden?: boolean;
  onOpen: (topic: IChatTopic) => void;
  onRename: (id: number, title: string) => void;
  onDelete: (id: number) => void;
};

const TopicItem = (props: IProps) => {
  const { topic, isOpen, isYearHidden, onOpen, onRename, onDelete } = props;
  const { translate } = useTranslation();
  const [isMenuOpen, setMenuOpen] = useState(false);
  const [isConfirmOpen, setConfirmOpen] = useState(false);
  const [isRenaming, setRenaming] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const onStartRename = () => {
    setNewTitle(topic.title);
    setRenaming(true);
  };

  const onSaveTitle = () => {
    if (!isRenaming) {
      return;
    }
    setRenaming(false);
    const title = newTitle.trim();
    if (title && title !== topic.title) {
      onRename(topic.id, title);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "Enter") {
      onSaveTitle();
    }
    if (event.key === "Escape") {
      event.stopPropagation();
      setRenaming(false);
    }
  };

  const items: MenuProps["items"] = [
    {
      key: "rename",
      icon: <EditIcon {...ICON_PROPS} />,
      label: translate("agent.topic.rename"),
      onClick: onStartRename,
    },
    {
      key: "delete",
      danger: true,
      disabled: topic.isRunning,
      icon: <TrashIcon {...ICON_PROPS} />,
      label: translate("button.delete"),
      onClick: () => setConfirmOpen(true),
    },
  ];

  const onConfirmOpenChange = (isShown: boolean) => {
    if (!isShown) {
      setConfirmOpen(false);
    }
  };

  if (isRenaming) {
    return (
      <Wrapper className={`renaming ${isOpen ? "open" : ""}`}>
        <Input
          variant="borderless"
          value={newTitle}
          onChange={(event) => setNewTitle(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={onSaveTitle}
          maxLength={MAX_TITLE_LENGTH}
          autoFocus
          className="custom-input rename-input"
        />
      </Wrapper>
    );
  }

  const isMenuShown = isMenuOpen || isConfirmOpen;
  return (
    <Wrapper className={`${isOpen ? "open" : ""} ${isMenuShown ? "menu" : ""}`}>
      <button
        type="button"
        className="topic"
        onClick={() => onOpen(topic)}
        title={topic.title}
      >
        <span className="title">{topic.title}</span>
        {topic.isRunning && <span className="running" />}
        <span className="time">
          {formatMessengerTime(topic.lastMessageAt, isYearHidden)}
        </span>
      </button>

      <Popconfirm
        open={isConfirmOpen}
        onOpenChange={onConfirmOpenChange}
        title={translate("confirmDelete")}
        okText={translate("yes")}
        cancelText={translate("no")}
        okButtonProps={{ danger: true }}
        onConfirm={() => onDelete(topic.id)}
        placement="bottomRight"
      >
        <Dropdown
          open={isMenuOpen}
          onOpenChange={setMenuOpen}
          menu={{ items }}
          popupRender={(menu) => <MenuPopupWrapper>{menu}</MenuPopupWrapper>}
          trigger={["click"]}
          placement="bottomRight"
        >
          <button
            type="button"
            className="menu-button"
            aria-label={translate("more")}
          >
            <MoreIcon width={12} height={12} color="currentColor" />
          </button>
        </Dropdown>
      </Popconfirm>
    </Wrapper>
  );
};

export default TopicItem;
