import { useState } from "react";
import { Dropdown, MenuProps, Popconfirm } from "antd";
import { IWorkflow } from "@/electron/type";
import { useTranslation } from "@/hook";
import {
  CopyIcon,
  SettingIcon,
  MoreIcon,
  TrashIcon,
  UploadIcon,
} from "@/component/Icon";
import { MenuButtonWrapper, MenuPopupWrapper } from "./style";

const ICON_PROPS = { width: 12, height: 12, color: "currentColor" };

type IProps = {
  workflow: IWorkflow;
  onOpenSetting: (workflow: IWorkflow) => void;
  onDuplicate: (workflow: IWorkflow) => void;
  onExport: (workflowId: number) => void;
  onDelete: (workflowId: number) => void;
};

const CardMenu = (props: IProps) => {
  const { workflow, onOpenSetting, onDuplicate, onExport, onDelete } = props;
  const { translate } = useTranslation();
  const [isMenuOpen, setMenuOpen] = useState(false);
  const [isConfirmOpen, setConfirmOpen] = useState(false);

  const items: MenuProps["items"] = [
    {
      key: "setting",
      icon: <SettingIcon {...ICON_PROPS} />,
      label: translate("button.setting"),
      onClick: () => onOpenSetting(workflow),
    },
    {
      key: "duplicate",
      icon: <CopyIcon {...ICON_PROPS} />,
      label: translate("workflow.duplicate"),
      onClick: () => onDuplicate(workflow),
    },
    {
      key: "export",
      icon: <UploadIcon {...ICON_PROPS} />,
      label: translate("button.export"),
      onClick: () => onExport(workflow?.id!),
    },
    { type: "divider" },
    {
      key: "delete",
      danger: true,
      icon: <TrashIcon {...ICON_PROPS} />,
      label: translate("button.delete"),
      onClick: () => setConfirmOpen(true),
    },
  ];

  const onConfirmOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setConfirmOpen(false);
    }
  };

  return (
    <Popconfirm
      open={isConfirmOpen}
      onOpenChange={onConfirmOpenChange}
      title={
        <span style={{ width: "30rem", display: "block" }}>
          {translate("workflow.confirm.deleteGroupWorkflow")}
        </span>
      }
      okText={translate("yes")}
      cancelText={translate("no")}
      okButtonProps={{ danger: true }}
      onConfirm={() => onDelete(workflow?.id!)}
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
        <MenuButtonWrapper type="button" aria-label={translate("more")}>
          <MoreIcon color="currentColor" />
        </MenuButtonWrapper>
      </Dropdown>
    </Popconfirm>
  );
};

export default CardMenu;
