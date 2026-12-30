import { useEffect, useState } from "react";
import _ from "lodash";
import { Popover, theme } from "antd";
import { DownOutlined } from "@ant-design/icons";
import SidePanel from "../SidePanel";
import { useChangeTint } from "../SidePanel/useChangeTint";
import { useSidePanelData } from "../SidePanel/useSidePanelData";
import UsdValue from "../SidePanel/UsdValue";
import { BalancePickerButton } from "./style";

type IProps = {
  encryptKey: string;
};

const BalanceButton = (props: IProps) => {
  const { encryptKey } = props;
  const sidePanelData = useSidePanelData(encryptKey);
  const { token } = theme.useToken();
  const [isOpen, setIsOpen] = useState(false);
  const { balance } = sidePanelData;
  const totalUsdValue = balance ? balance.totalUsdValue : null;
  const total = totalUsdValue === null ? null : _.round(totalUsdValue, 2);
  const totalRef = useChangeTint<HTMLSpanElement>(
    total || 0,
    !balance || balance.isLoading,
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const onWindowBlur = () => {
      if (document.activeElement?.tagName === "IFRAME") {
        setIsOpen(false);
      }
    };
    window.addEventListener("blur", onWindowBlur);
    return () => window.removeEventListener("blur", onWindowBlur);
  }, [isOpen]);

  if (!balance) {
    return null;
  }

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      open={isOpen}
      onOpenChange={setIsOpen}
      content={<SidePanel data={sidePanelData} isInPopover />}
      destroyOnHidden
    >
      <BalancePickerButton
        type="button"
        className="balance-button"
        $background={token.colorBgLayout}
        $height={token.controlHeight}
        $borderRadius={token.borderRadius}
      >
        <span className="total" ref={totalRef}>
          <UsdValue value={total} />
        </span>
        <DownOutlined className="arrow" />
      </BalancePickerButton>
    </Popover>
  );
};

export default BalanceButton;
