import _ from "lodash";
import { ICampaign, ISetting } from "@/electron/type";
import { useTranslation } from "@/hook";
import { getWalletLabel, listChainConfig } from "@/page/Agent/config";
import OptionItem from "../OptionItem";

type IProps = {
  setting: ISetting;
  listCampaign: ICampaign[];
  isActive: boolean;
  onLoad: (setting: ISetting) => void;
};

// one preset in the popover above the chat
const PresetOption = (props: IProps) => {
  const { setting, listCampaign, isActive, onLoad } = props;
  const { translate } = useTranslation();
  const agentSetting = setting.agentSetting;

  const chainConfig = _.find(listChainConfig, {
    dexscreenerKey: agentSetting?.chainKey,
  });
  const campaign = listCampaign.find(
    (item) => item.id === agentSetting?.campaignId,
  );
  const walletLabel = getWalletLabel(
    Boolean(agentSetting?.isAllWallet),
    agentSetting?.selectedProfileIds?.length || 0,
    translate,
  );
  // example: "Trade Solana · 3 wallets"
  const description = [campaign?.name, walletLabel].filter(Boolean).join(" · ");

  return (
    <OptionItem
      name={setting.name}
      description={description}
      logo={chainConfig?.logo}
      isActive={isActive}
      onClick={() => onLoad(setting)}
    />
  );
};

export default PresetOption;
