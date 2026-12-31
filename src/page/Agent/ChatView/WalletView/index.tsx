import _ from "lodash";
import { useEffect, useMemo, useState } from "react";
import { Select, Row, Col, Form, Input, Tooltip, message } from "antd";
import { connect } from "react-redux";
import copy from "copy-to-clipboard";
import { RootState } from "@/redux/store";
import { CHAIN_TYPE } from "@/electron/constant";
import { useOpenExternalLink } from "@/hook";
import {
  useGetListCampaign,
  useGetListCampaignProfile,
  useGetListNodeEndpointGroup,
  useTranslation,
} from "@/hook";
import { useSetCacheEncryptKey } from "@/hook/encryptKeyCache";
import {
  ICampaign,
  ICampaignProfile,
  INodeEndpointGroup,
} from "@/electron/type";
import {
  getChainConfig,
  getPortfolioAppImg,
  getPortfolioAppUrl,
  IChainConfig,
} from "@/service/util";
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
import {
  ChainWrapper,
  OptionWrapper,
  WalletViewWrapper,
  PortfolioAppWrapper,
} from "./style";
import { EMPTY_STRING } from "@/config/constant";
import { PasswordInput } from "@/component/Input";
import { CopyIcon, CheckIcon } from "@/component/Icon";
import { isNodeGroupOfChain, listChainConfig } from "@/page/Agent/config";
import SectionCard from "@/component/SectionCard";
import SwitchRow from "@/component/SwitchRow";

let searchNodeEndpointGroupTimeOut: any = null;
let searchCampaignTimeOut: any = null;
let searchCampaignProfileTimeOut: any = null;

const { Option } = Select;
const { TextArea } = Input;

const WalletView = (props: any) => {
  const {
    agentContextMap,
    selectedAgentProfileId,
    listNodeEndpointGroup,
    listCampaign,
    listCampaignProfile,
    setEncryptKey,
    encryptKey,
  } = props;

  const {
    chainKey,
    nodeEndpointGroupId,
    tokenAddress,
    campaignId,
    listProfileId,
    isAllWallet,
  } =
    (selectedAgentProfileId ? agentContextMap[selectedAgentProfileId] : null) ||
    (defaultAgentContext as IAgentContext);

  const { translate, locale } = useTranslation();
  const [form] = Form.useForm();
  const [copiedAddress, setCopiedAddress] = useState<string | null>(null);

  const { getListNodeEndpointGroup, loading: isSelectLoading } =
    useGetListNodeEndpointGroup();
  const { getListCampaign, loading: isSelectCampaignLoading } =
    useGetListCampaign();
  const { getListCampaignProfile, loading: getListCampaignProfileLoading } =
    useGetListCampaignProfile();
  const { openExternalLink } = useOpenExternalLink();
  const { setCacheEncryptKey } = useSetCacheEncryptKey();

  useEffect(() => {
    getListNodeEndpointGroup({ page: 1, pageSize: 1000 });
    if (!chainKey) {
      props?.actSaveChainKey("solana");
    }
  }, []);

  useEffect(() => {
    form.setFieldsValue({ encryptKey: "" });
  }, [campaignId]);

  useEffect(() => {
    if (campaignId) {
      getListCampaignProfile({
        page: 1,
        pageSize: 50,
        campaignId,
        encryptKey,
        isActive: true,
      });
    } else {
      props?.actSaveListProfileId([]);
    }
  }, [campaignId, encryptKey]);

  const listValidNodeEndpointGroup = useMemo(() => {
    const chainConfig =
      _.find(listChainConfig, {
        dexscreenerKey: chainKey,
      }) || null;

    const listData = listNodeEndpointGroup?.filter(
      (group: INodeEndpointGroup) => isNodeGroupOfChain(group, chainConfig),
    );
    return listData;
  }, [listNodeEndpointGroup, chainKey]);

  useEffect(() => {
    if (
      chainKey === "solana" &&
      !nodeEndpointGroupId &&
      listValidNodeEndpointGroup?.length > 0
    ) {
      props?.actSaveNodeEndpointGroupId(listValidNodeEndpointGroup[0]?.id);
    }
  }, [chainKey, nodeEndpointGroupId, listValidNodeEndpointGroup]);

  const onSearchNodeEndpointGroup = (text: string) => {
    if (searchNodeEndpointGroupTimeOut) {
      clearTimeout(searchNodeEndpointGroupTimeOut);
    }
    searchNodeEndpointGroupTimeOut = setTimeout(() => {
      getListNodeEndpointGroup({ page: 1, pageSize: 1000, searchText: text });
    }, 200);
  };

  const onChangeChainKey = (value: string) => {
    props?.actSaveChainKey(value);
    props?.actSaveNodeEndpointGroupId(null);
    props?.actSaveTokenAddress("");
  };

  const onChangeNodeEndpointGroupId = (value: number) => {
    props?.actSaveNodeEndpointGroupId(value);
  };

  const onChangeTokenAddress = (value: string) => {
    props?.actSaveTokenAddress(value);
  };

  const onSearchCampaign = (text: string) => {
    if (searchCampaignTimeOut) {
      clearTimeout(searchCampaignTimeOut);
    }
    searchCampaignTimeOut = setTimeout(() => {
      getListCampaign({ page: 1, pageSize: 1000, searchText: text });
    }, 200);
  };

  const onChangeCampaign = (value: number) => {
    props?.actSaveCampaignId(value);
    props?.actSaveListProfileId([]);
  };

  const onChangeListProfileId = (value: number[]) => {
    props?.actSaveListProfileId(value);
  };

  const onChangeEncryptKey = (value: string) => {
    setEncryptKey(value);
    setCacheEncryptKey(campaignId || 0, value);
  };

  const onChangeIsAllWallet = (isChecked: boolean) => {
    props?.actSaveIsAllWallet(isChecked);
    if (isChecked) {
      props?.actSaveListProfileId([]);
    }
  };

  const onSearchCampaignProfile = (text: string) => {
    if (!campaignId) {
      return;
    }
    if (searchCampaignProfileTimeOut) {
      clearTimeout(searchCampaignProfileTimeOut);
    }
    searchCampaignProfileTimeOut = setTimeout(() => {
      getListCampaignProfile({
        page: 1,
        pageSize: 50,
        searchText: text,
        encryptKey,
        campaignId,
        isActive: true,
      });
    }, 200);
  };

  const onCopyAddress = (address: string) => {
    copy(address);
    message.success(translate("copied"));
    setCopiedAddress(address);
    setTimeout(() => {
      setCopiedAddress(null);
    }, 1500);
  };

  const onViewPortfolio = (walletAddress: string, portfolioApp: string) => {
    const url = getPortfolioAppUrl(walletAddress, portfolioApp);
    openExternalLink(url);
  };

  return (
    <WalletViewWrapper>
      <Form layout="vertical" form={form}>
        <SectionCard
          title={translate("agent.networkAndToken")}
          description={translate("agent.networkAndTokenDescription")}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label={`${translate("agent.chain")}:`}
                rules={[
                  {
                    required: true,
                    message: translate("form.requiredField"),
                  },
                ]}
              >
                <Select
                  size="large"
                  className="custom-select"
                  placeholder={translate("workflow.selectChain")}
                  onChange={onChangeChainKey}
                  optionLabelProp="label"
                  showSearch
                  value={chainKey || null}
                >
                  {listChainConfig?.map((config) => {
                    return (
                      <Option
                        key={config?.dexscreenerKey}
                        value={config?.dexscreenerKey}
                        label={
                          <ChainWrapper>
                            <div className="icon">
                              <img src={config?.logo} alt="" />
                            </div>
                            <span className="text">{config?.chainName}</span>
                          </ChainWrapper>
                        }
                      >
                        <OptionWrapper>
                          <div className="icon">
                            <img src={config?.logo} alt="" />
                          </div>

                          <div className="content">
                            <div className="name">{config?.chainName}</div>
                            {config.chainId !== 0 && (
                              <div className="description">
                                {translate("agent.chainId")}: {config.chainId}
                              </div>
                            )}
                          </div>
                        </OptionWrapper>
                      </Option>
                    );
                  })}
                </Select>
              </Form.Item>
            </Col>

            <Col span={12}>
              <Form.Item
                label={`${translate("nodeEndpoint.group")}:`}
                rules={[
                  {
                    required: true,
                    message: translate("form.requiredField"),
                  },
                ]}
              >
                <Select
                  placeholder={translate("nodeEndpoint.groupPlaceholder")}
                  size="large"
                  className="custom-select"
                  showSearch
                  onSearch={onSearchNodeEndpointGroup}
                  filterOption={false}
                  loading={isSelectLoading}
                  optionLabelProp="label"
                  value={nodeEndpointGroupId || null}
                  onChange={onChangeNodeEndpointGroupId}
                >
                  {listValidNodeEndpointGroup?.map(
                    (group: INodeEndpointGroup) => {
                      const chainConfig = _.find(getChainConfig(locale), {
                        key: group?.chainType || CHAIN_TYPE.EVM,
                      }) as IChainConfig;

                      return (
                        <Option
                          key={group?.id}
                          value={group?.id}
                          label={
                            <ChainWrapper>
                              <div className="icon">
                                <img src={chainConfig?.image} alt="" />
                              </div>
                              <span className="text">{group?.name}</span>
                            </ChainWrapper>
                          }
                        >
                          <OptionWrapper>
                            <div className="icon">
                              <img src={chainConfig?.image} alt="" />
                            </div>

                            <div className="content">
                              <div className="name">{group?.name}</div>
                              <div className="description">
                                {translate("nodeProvider.totalNode")}:{" "}
                                {group?.totalNodeEndpoint || 0}
                              </div>
                            </div>
                          </OptionWrapper>
                        </Option>
                      );
                    },
                  )}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label={`${translate("tokenAddress")}:`}
            tooltip={translate("agent.tokenAddressTooltip")}
            rules={[
              {
                required: true,
                message: translate("form.requiredField"),
              },
            ]}
          >
            <TextArea
              placeholder={translate("agent.enterTokenAddress")}
              className="custom-input"
              size="large"
              rows={1}
              style={{ resize: "none" }}
              value={tokenAddress}
              onChange={(e) => onChangeTokenAddress(e.target.value)}
              allowClear
            />
          </Form.Item>
        </SectionCard>

        <SectionCard
          title={translate("agent.contextWallets")}
          description={translate("agent.contextWalletsDescription")}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label={`${translate("sidebar.campaign")}:`}
                rules={[
                  {
                    required: true,
                    message: translate("form.requiredField"),
                  },
                ]}
              >
                <Select
                  size="large"
                  className="custom-select"
                  placeholder={translate("schedule.selectCampaign")}
                  showSearch
                  onSearch={onSearchCampaign}
                  filterOption={false}
                  value={campaignId}
                  loading={isSelectCampaignLoading}
                  onChange={onChangeCampaign}
                  optionLabelProp="label"
                  style={{ transform: "scaleY(0.975)" }}
                >
                  {listCampaign?.map((campaign: ICampaign) => (
                    <Option
                      key={campaign?.id}
                      value={campaign?.id}
                      label={campaign?.name}
                    >
                      <OptionWrapper>
                        <div className="content">
                          <div className="name">
                            {campaign?.name || EMPTY_STRING}
                          </div>
                          <div className="description">
                            {campaign?.note || EMPTY_STRING}
                          </div>
                        </div>
                      </OptionWrapper>
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col span={12}>
              <Form.Item
                label={`${translate("wallet.encryptKey")}:`}
                tooltip={translate("agent.contextEncryptKeyTooltip")}
              >
                <PasswordInput
                  name="encryptKey"
                  placeholder={translate("wallet.enterEncryptKey")}
                  onChange={onChangeEncryptKey}
                  extendClass="encryptKey-agent"
                  initialValue={encryptKey ? "•" : ""}
                  shouldHideValue={true}
                />
              </Form.Item>
            </Col>
          </Row>

          <SwitchRow
            name="contextAllWallet"
            title={translate("agent.useAllWallet")}
            description={
              campaignId
                ? translate("agent.useAllWalletDescription")
                : translate("agent.selectCampaignFirst")
            }
            isChecked={Boolean(isAllWallet)}
            onChange={onChangeIsAllWallet}
            isDisabled={!campaignId}
            hasFieldBelow={Boolean(campaignId) && !isAllWallet}
          />

          {campaignId && !isAllWallet && (
            <Form.Item
              extra={
                listProfileId?.length
                  ? undefined
                  : translate("agent.noWalletChosen")
              }
            >
              <Select
                placeholder={translate("agent.selectWalletProfiles")}
                size="large"
                className="custom-select"
                showSearch
                onSearch={onSearchCampaignProfile}
                filterOption={false}
                loading={getListCampaignProfileLoading}
                optionLabelProp="label"
                value={listProfileId}
                mode="multiple"
                onChange={onChangeListProfileId}
              >
                {listCampaignProfile?.map(
                  (campaignProfile: ICampaignProfile) => {
                    let note = campaignProfile?.note || EMPTY_STRING;
                    let isShowWallet = false;
                    if (
                      campaignProfile?.wallet &&
                      !campaignProfile?.wallet?.isEncrypted
                    ) {
                      note = campaignProfile?.wallet?.address || EMPTY_STRING;
                      isShowWallet = true;
                    }

                    const portfolioApp =
                      campaignProfile?.walletGroup?.portfolioApp;

                    if (!portfolioApp || !campaignProfile?.wallet?.address) {
                      return EMPTY_STRING;
                    }

                    return (
                      <Option
                        key={campaignProfile?.id}
                        value={campaignProfile?.id}
                        label={campaignProfile?.name}
                      >
                        <OptionWrapper>
                          <div className="content">
                            <div className="name">
                              {campaignProfile?.name || EMPTY_STRING}
                            </div>

                            <div className="description">
                              <span>{note}</span>

                              {isShowWallet && (
                                <Tooltip
                                  title={translate("copy")}
                                  placement="top"
                                >
                                  {copiedAddress === note ? (
                                    <div className="copy-icon copied">
                                      <CheckIcon />
                                    </div>
                                  ) : (
                                    <div
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onCopyAddress(note);
                                      }}
                                      className="copy-icon icon-motion"
                                    >
                                      <CopyIcon />
                                    </div>
                                  )}
                                </Tooltip>
                              )}

                              {isShowWallet && (
                                <PortfolioAppWrapper
                                  onClick={() => {
                                    onViewPortfolio(
                                      campaignProfile?.wallet?.address || "",
                                      campaignProfile?.walletGroup
                                        ?.portfolioApp || "",
                                    );
                                  }}
                                >
                                  <div className="icon">
                                    <img
                                      src={getPortfolioAppImg(portfolioApp)}
                                      alt=""
                                    />
                                  </div>
                                </PortfolioAppWrapper>
                              )}
                            </div>
                          </div>
                        </OptionWrapper>
                      </Option>
                    );
                  },
                )}
              </Select>
            </Form.Item>
          )}
        </SectionCard>
      </Form>
    </WalletViewWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    agentContextMap: state?.Agent?.agentContextMap || {},
    selectedAgentProfileId: state?.Agent?.selectedAgentProfile?.id || null,
    listNodeEndpointGroup: state?.NodeEndpointGroup?.listNodeEndpointGroup,
    listCampaign: state?.Campaign?.listCampaign,
    listCampaignProfile: state?.CampaignProfile?.listCampaignProfile,
  }),
  {
    actSaveChainKey,
    actSaveNodeEndpointGroupId,
    actSaveTokenAddress,
    actSaveCampaignId,
    actSaveListProfileId,
    actSaveIsAllWallet,
  },
)(WalletView);
