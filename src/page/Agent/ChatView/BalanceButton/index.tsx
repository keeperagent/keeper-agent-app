import { useEffect, useState } from "react";
import _ from "lodash";
import { Popover, theme } from "antd";
import { DownOutlined } from "@ant-design/icons";
import AnimatedNumber from "@/component/AnimatedNumber";
import SidePanel from "../SidePanel";
import { useChangeTint } from "../SidePanel/useChangeTint";
import { useSidePanelData } from "../SidePanel/useSidePanelData";
import { USD_FORMAT_OPTION } from "../SidePanel/util";
import { BalancePickerButton } from "./style";

const BalanceButton = () => {
  const sidePanelData = useSidePanelData();
  const { token } = theme.useToken();
  const [isOpen, setIsOpen] = useState(false);
  const total = _.round(sidePanelData.balance?.totalUsdValue || 0, 2);
  const totalRef = useChangeTint<HTMLSpanElement>(total);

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

  if (!sidePanelData.balance) {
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
          <AnimatedNumber value={total} format={USD_FORMAT_OPTION} />
        </span>
        <DownOutlined className="arrow" />
      </BalancePickerButton>
    </Popover>
  );
};

export default BalanceButton;
