import { useMemo } from "react";
import _ from "lodash";
import { Badge, Popconfirm } from "antd";
import { ISetting, ICampaign, INodeEndpointGroup } from "@/electron/type";
import { useTranslation } from "@/hook";
import { OutlineButton } from "@/component/Button";
import {
  getWalletLabel,
  listChainConfig,
  truncateAddress,
} from "@/page/Agent/config";
import { PresetItemWrapper } from "./style";

interface PresetItemProps {
  setting: ISetting;
  listNodeEndpointGroup: INodeEndpointGroup[];
  listCampaign: ICampaign[];
  onLoad: (setting: ISetting) => void;
  onDelete: (id: number) => void;
  isActive?: boolean;
}

const PresetItem = (props: PresetItemProps) => {
  const {
    setting,
    listNodeEndpointGroup,
    listCampaign,
    onLoad,
    onDelete,
    isActive,
  } = props;
  const { translate } = useTranslation();

  const parsed = useMemo(
    () => JSON.parse(setting.data || "{}"),
    [setting.data],
  );

  const presetChain = useMemo(
    () => _.find(listChainConfig, { dexscreenerKey: parsed.chainKey }),
    [parsed.chainKey],
  );

  const presetNodeGroup = useMemo(
    () => _.find(listNodeEndpointGroup, { id: parsed.nodeEndpointGroupId }),
    [listNodeEndpointGroup, parsed.nodeEndpointGroupId],
  );

  const presetCampaign = useMemo(
    () => _.find(listCampaign, { id: parsed.campaignId }),
    [listCampaign, parsed.campaignId],
  );

  const walletLabel = getWalletLabel(
    Boolean(parsed.isAllWallet),
    JSON.parse(parsed.selectedProfileIds || "[]").length,
    translate,
  );

  return (
    <PresetItemWrapper $isActive={isActive}>
      <div
        className="preset-item-info"
        onClick={() => onLoad(setting)}
        title={translate("button.load")}
      >
        <div className="preset-item-name">
          <span>{setting.name}</span>
          {isActive && <Badge status="success" className="preset-active-dot" />}
        </div>

        <div className="preset-item-detail">
          {presetChain && <span>{presetChain.chainName}</span>}
          {presetNodeGroup && <span>{presetNodeGroup.name}</span>}
          {parsed.tokenAddress && (
            <span>{truncateAddress(parsed.tokenAddress)}</span>
          )}
          {presetCampaign && <span>{presetCampaign.name}</span>}
          <span>{walletLabel}</span>
        </div>
      </div>

      <div className="preset-item-actions">
        <OutlineButton
          text={translate("button.load")}
          onClick={() => onLoad(setting)}
        />

        <Popconfirm
          title={translate("confirmDelete")}
          onConfirm={() => onDelete(setting.id!)}
          okText={translate("yes")}
          cancelText={translate("no")}
          placement="left"
        >
          <OutlineButton
            className="preset-action-delete"
            text={translate("button.delete")}
          />
        </Popconfirm>
      </div>
    </PresetItemWrapper>
  );
};

export default PresetItem;
