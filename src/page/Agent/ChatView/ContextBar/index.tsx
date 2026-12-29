import { useEffect, useMemo, useState, Fragment } from "react";
import _ from "lodash";
import { connect } from "react-redux";
import { Drawer, Input, message, Popover, Empty, Button, Tooltip } from "antd";
import OutlineButton from "@/component/Button/OutlineButton";
import { SettingIcon } from "@/component/Icon";
import { RootState } from "@/redux/store";
import {
  useGetListCampaign,
  useGetListNodeEndpointGroup,
  useTranslation,
} from "@/hook";
import {
  useGetListSetting,
  useCreateSetting,
  useUpdateSetting,
  useDeleteSetting,
} from "@/hook/setting";
import {
  ISetting,
  SETTING_TYPE,
  ICampaign,
  INodeEndpointGroup,
} from "@/electron/type";
import { CHAIN_TYPE } from "@/electron/constant";
import { getChainConfig, IChainConfig } from "@/service/util";
import {
  actSaveChainKey,
  actSaveNodeEndpointGroupId,
  actSaveTokenAddress,
  actSaveCampaignId,
  actSaveListProfileId,
  actSaveIsAllWallet,
  defaultAgentContext,
  IAgentContext,
} from "@/redux/agent";
import { useGetCacheEncryptKey } from "@/hook/encryptKeyCache";
import {
  getWalletLabel,
  isNodeGroupOfChain,
  listChainConfig,
  truncateAddress,
} from "@/page/Agent/config";
import SectionCard from "@/component/SectionCard";
import WalletView from "../WalletView";
import OptionItem from "./OptionItem";
import PresetItem from "./PresetItem";
import PresetOption from "./PresetOption";
import {
  ContextBarWrapper,
  OptionListWrapper,
  WalletFooter,
  DrawerSavePreset,
  DrawerPresetSection,
} from "./style";
import { EMPTY_STRING } from "@/config/constant";

const CHIP_TOOLTIP_OVERLAY_STYLE = { fontSize: "1.2rem" };

const useChipTooltip = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isHovering, setIsHovering] = useState(false);

  const onMenuOpenChange = (open: boolean) => {
    setIsMenuOpen(open);
    if (open) {
      setIsHovering(false);
    }
  };

  return {
    isMenuOpen,
    tooltipOpen: isHovering && !isMenuOpen,
    onMenuOpenChange,
    onTooltipOpenChange: setIsHovering,
  };
};

const ContextBar = (props: any) => {
  const {
    agentContextMap,
    selectedAgentProfileId,
    listNodeEndpointGroup,
    listCampaign,
    listAgentSetting,
    setEncryptKey,
    encryptKey,
  } = props;

  const {
    chainKey,
    nodeEndpointGroupId,
    tokenAddress,
    campaignId,
    isAllWallet,
    listProfileId,
  } =
    (selectedAgentProfileId ? agentContextMap[selectedAgentProfileId] : null) ||
    (defaultAgentContext as IAgentContext);

  const { translate, locale } = useTranslation();
  const { getListNodeEndpointGroup } = useGetListNodeEndpointGroup();
  const { getListCampaign } = useGetListCampaign();
  const { getListSetting } = useGetListSetting();
  const { createSetting, loading: isCreateLoading } = useCreateSetting({
    onSuccess: (setting) => setActivePresetId(setting.id || null),
  });
  const { updateSetting, loading: isUpdateLoading } = useUpdateSetting();
  const { deleteSetting } = useDeleteSetting();

  const {
    getCacheEncryptKey,
    cachedEncryptKey,
    loading: isEncryptKeyLoading,
  } = useGetCacheEncryptKey();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [presetPopoverOpen, setPresetPopoverOpen] = useState(false);
  const [drawerPresetName, setDrawerPresetName] = useState("");
  const [activePresetId, setActivePresetId] = useState<number | null>(null);

  const chainChipTooltip = useChipTooltip();
  const nodeProviderChipTooltip = useChipTooltip();
  const tokenChipTooltip = useChipTooltip();
  const campaignChipTooltip = useChipTooltip();

  useEffect(() => {
    getListNodeEndpointGroup({ page: 1, pageSize: 100 });
    getListCampaign({ page: 1, pageSize: 100 });
    getListSetting({
      page: 1,
      pageSize: 1000,
      type: SETTING_TYPE.AGENT_PRESET,
      scopeId: selectedAgentProfileId,
    });
    setDrawerPresetName("");
  }, [selectedAgentProfileId]);

  useEffect(() => {
    setEncryptKey("");
    if (campaignId) {
      getCacheEncryptKey(campaignId);
    }
  }, [campaignId]);

  useEffect(() => {
    if (campaignId && !isEncryptKeyLoading && cachedEncryptKey) {
      setEncryptKey(cachedEncryptKey);
    }
  }, [isEncryptKeyLoading, cachedEncryptKey]);

  const listPreset: ISetting[] = useMemo(
    () =>
      (listAgentSetting || []).filter(
        (setting: ISetting) =>
          setting.type === SETTING_TYPE.AGENT_PRESET &&
          (setting.scopeId || null) === selectedAgentProfileId,
      ),
    [listAgentSetting, selectedAgentProfileId],
  );

  const matchingPreset = useMemo(() => {
    return listPreset.find((setting: ISetting) => {
      const agentSetting = setting.agentSetting;

      return (
        agentSetting?.chainKey === chainKey &&
        agentSetting?.nodeEndpointGroupId === nodeEndpointGroupId &&
        agentSetting?.campaignId === campaignId &&
        // the same wallets in another order are the same settings
        _.isEqual(
          _.sortBy(agentSetting?.selectedProfileIds || []),
          _.sortBy(listProfileId || []),
        ) &&
        agentSetting?.isAllWallet === isAllWallet &&
        (agentSetting?.tokenAddress || "") === (tokenAddress || "")
      );
    });
  }, [
    listPreset,
    chainKey,
    nodeEndpointGroupId,
    campaignId,
    listProfileId,
    isAllWallet,
    tokenAddress,
  ]);

  useEffect(() => {
    if (matchingPreset) {
      setActivePresetId(matchingPreset.id || null);
      setDrawerPresetName(matchingPreset.name || "");
    } else {
      // the name stays, so a loaded preset can be changed and updated
      setActivePresetId(null);
    }
  }, [matchingPreset]);

  // the name decides: a preset with this name is updated, a new name creates one
  const presetWithSameName = useMemo(
    () =>
      listPreset.find((setting) => setting.name === drawerPresetName.trim()),
    [listPreset, drawerPresetName],
  );

  const chainConfig = useMemo(() => {
    return _.find(listChainConfig, { dexscreenerKey: chainKey }) || null;
  }, [chainKey]);

  const filteredNodeEndpointGroups = useMemo(() => {
    return listNodeEndpointGroup?.filter((group: INodeEndpointGroup) =>
      isNodeGroupOfChain(group, chainConfig),
    );
  }, [listNodeEndpointGroup, chainConfig]);

  const nodeEndpointGroup = useMemo(() => {
    return _.find(listNodeEndpointGroup, { id: nodeEndpointGroupId }) || null;
  }, [listNodeEndpointGroup, nodeEndpointGroupId]);

  // shown only when the user must pick one, a picked group is changed in the settings
  const isNodeEndpointMissing =
    !nodeEndpointGroupId ||
    (listNodeEndpointGroup?.length > 0 && !nodeEndpointGroup);

  // a preset or an older choice can have a group of another chain, the user must pick again
  useEffect(() => {
    if (
      chainConfig &&
      nodeEndpointGroup &&
      !isNodeGroupOfChain(nodeEndpointGroup, chainConfig)
    ) {
      props?.actSaveNodeEndpointGroupId(null);
    }
  }, [chainConfig, nodeEndpointGroup]);

  const campaign = useMemo(() => {
    return _.find(listCampaign, { id: campaignId }) || null;
  }, [listCampaign, campaignId]);

  const walletLabel = getWalletLabel(
    isAllWallet,
    listProfileId?.length || 0,
    translate,
  );

  const onLoadPreset = (setting: ISetting) => {
    const agentSetting = setting.agentSetting;
    props?.actSaveChainKey(agentSetting?.chainKey || "");
    props?.actSaveNodeEndpointGroupId(
      agentSetting?.nodeEndpointGroupId || null,
    );
    props?.actSaveCampaignId(agentSetting?.campaignId || null);
    props?.actSaveIsAllWallet(agentSetting?.isAllWallet !== false);
    props?.actSaveListProfileId(agentSetting?.selectedProfileIds || []);
    props?.actSaveTokenAddress(agentSetting?.tokenAddress || "");
    setActivePresetId(setting.id || null);
    setDrawerPresetName(setting.name || "");
    setPresetPopoverOpen(false);
  };

  const onDeletePreset = (presetId: number) => {
    deleteSetting(presetId);
  };

  const onDrawerSavePreset = () => {
    if (isCreateLoading || isUpdateLoading) {
      return;
    }
    if (!drawerPresetName.trim()) {
      message.warning(translate("form.requiredField"));
      return;
    }

    const presetData = JSON.stringify({
      chainKey: chainKey || "",
      nodeEndpointGroupId: nodeEndpointGroupId || null,
      campaignId: campaignId || null,
      selectedProfileIds: JSON.stringify(listProfileId || []),
      isAllWallet: isAllWallet !== false,
      tokenAddress: tokenAddress || null,
    });

    if (presetWithSameName) {
      updateSetting({ ...presetWithSameName, data: presetData });
    } else {
      createSetting({
        name: drawerPresetName.trim(),
        type: SETTING_TYPE.AGENT_PRESET,
        scopeId: selectedAgentProfileId,
        data: presetData,
      });
    }
  };

  const onSelectChain = (value: string) => {
    props?.actSaveChainKey(value);
    props?.actSaveNodeEndpointGroupId(null);
    props?.actSaveTokenAddress("");
    chainChipTooltip.onMenuOpenChange(false);
  };

  const onSelectNodeEndpointGroup = (groupId: number) => {
    props?.actSaveNodeEndpointGroupId(groupId);
    nodeProviderChipTooltip.onMenuOpenChange(false);
  };

  const onSelectCampaign = (value: number) => {
    props?.actSaveCampaignId(value);
    props?.actSaveListProfileId([]);
    campaignChipTooltip.onMenuOpenChange(false);
  };

  const onOpenWalletSetting = () => {
    campaignChipTooltip.onMenuOpenChange(false);
    setDrawerOpen(true);
  };

  const chainContent = (
    <OptionListWrapper $width="18rem">
      {listChainConfig.map((config) => (
        <OptionItem
          key={config.dexscreenerKey}
          name={config.chainName}
          logo={config.logo}
          isActive={config.dexscreenerKey === chainKey}
          onClick={() => onSelectChain(config.dexscreenerKey)}
        />
      ))}
    </OptionListWrapper>
  );

  const listChainType = getChainConfig(locale) as IChainConfig[];
  const nodeEndpointContent = (
    <OptionListWrapper $width="22rem">
      {filteredNodeEndpointGroups?.map((group: INodeEndpointGroup) => (
        <OptionItem
          key={group.id}
          name={group.name}
          description={`${translate("nodeProvider.totalNode")}: ${group.totalNodeEndpoint || 0}`}
          logo={
            listChainType.find(
              ({ key }) => key === (group.chainType || CHAIN_TYPE.EVM),
            )?.image
          }
          isActive={group.id === nodeEndpointGroupId}
          onClick={() => onSelectNodeEndpointGroup(group.id!)}
        />
      ))}
    </OptionListWrapper>
  );

  const campaignContent = (
    <Fragment>
      <OptionListWrapper $width="26rem">
        {listCampaign?.map((campaignItem: ICampaign) => (
          <OptionItem
            key={campaignItem.id}
            name={campaignItem.name}
            description={campaignItem.note}
            isActive={campaignItem.id === campaignId}
            onClick={() => onSelectCampaign(campaignItem.id!)}
          />
        ))}
      </OptionListWrapper>

      {campaign && (
        <WalletFooter>
          <span className="wallet-label">{walletLabel}</span>
          <OutlineButton
            text={translate("agent.selectWalletProfiles")}
            onClick={onOpenWalletSetting}
          />
        </WalletFooter>
      )}
    </Fragment>
  );

  const presetContent = (
    <OptionListWrapper $width="26rem">
      {listPreset.length === 0 && (
        <div className="preset-empty">
          <Empty description={translate("agent.noPresets")} />
        </div>
      )}

      {listPreset.map((setting: ISetting) => (
        <PresetOption
          key={setting.id}
          setting={setting}
          listCampaign={listCampaign}
          isActive={setting.id === activePresetId}
          onLoad={onLoadPreset}
        />
      ))}
    </OptionListWrapper>
  );

  return (
    <Fragment>
      <ContextBarWrapper>
        <Popover
          trigger="click"
          placement="topLeft"
          open={chainChipTooltip.isMenuOpen}
          onOpenChange={chainChipTooltip.onMenuOpenChange}
          content={chainContent}
        >
          <Tooltip
            title={translate("agent.contextBar.chainTooltip")}
            overlayInnerStyle={CHIP_TOOLTIP_OVERLAY_STYLE}
            open={chainChipTooltip.tooltipOpen}
            onOpenChange={chainChipTooltip.onTooltipOpenChange}
          >
            <span
              className={`context-chip ${!chainConfig ? "placeholder" : ""}`}
            >
              {chainConfig && (
                <img className="chip-icon" src={chainConfig?.logo} alt="" />
              )}
              <span className="chip-label">
                {chainConfig?.chainName || EMPTY_STRING}
              </span>
            </span>
          </Tooltip>
        </Popover>

        {isNodeEndpointMissing && (
          <Popover
            trigger="click"
            placement="topLeft"
            open={
              nodeProviderChipTooltip.isMenuOpen &&
              filteredNodeEndpointGroups?.length > 0
            }
            onOpenChange={nodeProviderChipTooltip.onMenuOpenChange}
            content={nodeEndpointContent}
          >
            <Tooltip
              title={
                filteredNodeEndpointGroups?.length === 0
                  ? translate("agent.noNodeProvider")
                  : translate("agent.contextBar.nodeProviderTooltip")
              }
              overlayInnerStyle={CHIP_TOOLTIP_OVERLAY_STYLE}
              open={nodeProviderChipTooltip.tooltipOpen}
              onOpenChange={nodeProviderChipTooltip.onTooltipOpenChange}
            >
              <span
                className={`context-chip ${!nodeEndpointGroup ? "placeholder" : ""}`}
              >
                <span className="chip-label">
                  {nodeEndpointGroup?.name ||
                    translate("agent.nodeEndpointChip")}
                </span>
              </span>
            </Tooltip>
          </Popover>
        )}

        <Popover
          trigger="click"
          placement="topLeft"
          open={campaignChipTooltip.isMenuOpen && listCampaign?.length > 0}
          onOpenChange={campaignChipTooltip.onMenuOpenChange}
          content={campaignContent}
        >
          <Tooltip
            title={translate("agent.contextBar.campaignTooltip")}
            overlayInnerStyle={CHIP_TOOLTIP_OVERLAY_STYLE}
            open={campaignChipTooltip.tooltipOpen}
            onOpenChange={campaignChipTooltip.onTooltipOpenChange}
          >
            <span className={`context-chip ${!campaign ? "placeholder" : ""}`}>
              <span className="chip-label">
                {campaign?.name || translate("sidebar.campaign")}
              </span>
              {campaign && <span className="chip-wallet">· {walletLabel}</span>}
            </span>
          </Tooltip>
        </Popover>

        <Popover
          trigger="click"
          placement="topLeft"
          onOpenChange={tokenChipTooltip.onMenuOpenChange}
          content={
            <Input
              size="medium"
              value={tokenAddress}
              onChange={(event) =>
                props?.actSaveTokenAddress(event.target.value)
              }
              placeholder={translate("agent.enterTokenAddress")}
              style={{ width: "40rem", fontSize: "1.1rem" }}
              allowClear
              autoFocus
              className="custom-input"
            />
          }
        >
          <Tooltip
            title={tokenAddress || translate("agent.contextBar.tokenTooltip")}
            overlayInnerStyle={CHIP_TOOLTIP_OVERLAY_STYLE}
            open={tokenChipTooltip.tooltipOpen}
            onOpenChange={tokenChipTooltip.onTooltipOpenChange}
          >
            <span
              className={`context-chip ${!tokenAddress ? "placeholder" : ""}`}
            >
              <span className="chip-label">
                {tokenAddress ? truncateAddress(tokenAddress) : "Token"}
              </span>
            </span>
          </Tooltip>
        </Popover>

        <div className="context-actions">
          <Popover
            trigger="hover"
            placement="topRight"
            open={presetPopoverOpen}
            onOpenChange={setPresetPopoverOpen}
            content={presetContent}
          >
            <OutlineButton
              className="preset-button"
              text={translate("agent.presets")}
            />
          </Popover>

          <Tooltip title={translate("button.setting")}>
            <button
              type="button"
              className="setting-button"
              onClick={() => setDrawerOpen(true)}
              aria-label={translate("button.setting")}
            >
              <SettingIcon width={16} height={16} />
            </button>
          </Tooltip>
        </div>
      </ContextBarWrapper>

      <Drawer
        title={translate("agent.contextSettings")}
        placement="right"
        size="60rem"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        destroyOnHidden
      >
        <WalletView setEncryptKey={setEncryptKey} encryptKey={encryptKey} />

        <SectionCard
          title={translate("agent.presets")}
          description={translate("agent.presetsDescription")}
        >
          {!matchingPreset && (
            <DrawerSavePreset>
              <div className="preset-save-label">
                {translate("agent.saveCurrentSettings")}
              </div>

              <div className="preset-summary">
                {chainConfig && <span>{chainConfig.chainName}</span>}
                {nodeEndpointGroup && <span>{nodeEndpointGroup.name}</span>}
                {tokenAddress && <span>{truncateAddress(tokenAddress)}</span>}
                {campaign && <span>{campaign.name}</span>}
                <span>{walletLabel}</span>
              </div>

              <div className="preset-save-row">
                <Input
                  size="large"
                  placeholder={translate("agent.presetName")}
                  value={drawerPresetName}
                  onChange={(event) => setDrawerPresetName(event.target.value)}
                  onPressEnter={onDrawerSavePreset}
                  className="custom-input"
                />

                <Button
                  onClick={onDrawerSavePreset}
                  type="primary"
                  size="middle"
                  disabled={!drawerPresetName.trim()}
                  loading={isCreateLoading || isUpdateLoading}
                >
                  {presetWithSameName
                    ? translate("button.update")
                    : translate("button.createNew")}
                </Button>
              </div>
            </DrawerSavePreset>
          )}

          <DrawerPresetSection>
            {listPreset.length === 0 && (
              <div className="preset-empty">
                <Empty description={translate("agent.noPresets")} />
              </div>
            )}

            <div className="list-preset">
              {listPreset.map((setting: ISetting) => (
                <PresetItem
                  key={setting.id}
                  setting={setting}
                  listNodeEndpointGroup={listNodeEndpointGroup}
                  listCampaign={listCampaign}
                  onLoad={onLoadPreset}
                  onDelete={onDeletePreset}
                  isActive={setting.id === activePresetId}
                />
              ))}
            </div>
          </DrawerPresetSection>
        </SectionCard>
      </Drawer>
    </Fragment>
  );
};

export default connect(
  (state: RootState) => ({
    agentContextMap: state?.Agent?.agentContextMap || {},
    selectedAgentProfileId: state?.Agent?.selectedAgentProfile?.id || null,
    listNodeEndpointGroup: state?.NodeEndpointGroup?.listNodeEndpointGroup,
    listCampaign: state?.Campaign?.listCampaign,
    listAgentSetting: state?.Setting?.listSetting,
  }),
  {
    actSaveChainKey,
    actSaveNodeEndpointGroupId,
    actSaveTokenAddress,
    actSaveCampaignId,
    actSaveListProfileId,
    actSaveIsAllWallet,
  },
)(ContextBar);
