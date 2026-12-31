import React, { useEffect, useState, useMemo } from "react";
import {
  Modal,
  Form,
  Input,
  InputNumber,
  Row,
  Col,
  Select,
  Tooltip,
  message,
} from "antd";
import copy from "copy-to-clipboard";
import _ from "lodash";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import {
  IAgentProfile,
  ICampaign,
  IAgentSkill,
  IPreference,
  INodeEndpointGroup,
  ICampaignProfile,
  LLMProvider,
} from "@/electron/type";
import { DEFAULT_LLM_MODELS, CHAIN_TYPE } from "@/electron/constant";
import {
  useCreateAgentProfile,
  useUpdateAgentProfile,
  useGetAgentProfileEncryptKey,
} from "@/hook/agentProfile";
import { useGetListAgentSkill } from "@/hook/agentSkill";
import {
  useGetListNodeEndpointGroup,
  useGetListCampaignProfile,
  useTranslation,
  useCheckModelCapability,
  useOpenExternalLink,
} from "@/hook";
import { BASE_TOOL_REGISTRY } from "@/electron/agentCore/baseTool/registry";
import { LlmProviderPicker, PasswordInput } from "@/component";
import SectionCard from "@/component/SectionCard";
import SwitchRow from "@/component/SwitchRow";
import SwitchCard from "@/component/SwitchCard";
import { listChainConfig } from "@/page/Agent/config";
import {
  getChainConfig,
  getPortfolioAppImg,
  getPortfolioAppUrl,
  IChainConfig,
} from "@/service/util";
import { EMPTY_STRING } from "@/config/constant";
import { CopyIcon, CheckIcon } from "@/component/Icon";
import {
  OptionWrapper,
  ChainWrapper,
  PortfolioAppWrapper,
  SwitchWrapper,
  EncryptKeyWrapper,
} from "./style";

const { TextArea } = Input;
const { Option } = Select;

type Props = {
  open: boolean;
  profile: IAgentProfile | null;
  onClose: () => void;
  listCampaign?: ICampaign[];
  listAgentSkill?: IAgentSkill[];
  listNodeEndpointGroup?: INodeEndpointGroup[];
  listCampaignProfile?: ICampaignProfile[];
  preference?: IPreference | null;
};

const getDefaultModelForProvider = (
  provider: string,
  preference: IPreference | null | undefined,
): string => {
  if (provider === LLMProvider.OPENAI) {
    return preference?.openAIModel || DEFAULT_LLM_MODELS[LLMProvider.OPENAI];
  }

  if (provider === LLMProvider.GEMINI) {
    return (
      preference?.googleGeminiModel || DEFAULT_LLM_MODELS[LLMProvider.GEMINI]
    );
  }

  return preference?.anthropicModel || DEFAULT_LLM_MODELS[LLMProvider.CLAUDE];
};

const ModalAgentProfile = (props: Props) => {
  const {
    open,
    profile,
    onClose,

    listCampaign,
    listAgentSkill,
    listNodeEndpointGroup,
    listCampaignProfile,
    preference,
  } = props;

  const [llmProvider, setLlmProvider] = useState<string>(LLMProvider.CLAUDE);
  const [encryptKeyValue, setEncryptKeyValue] = useState<string>("");
  const [isToolOpen, setToolOpen] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState<string | null>(null);

  const { translate, locale } = useTranslation();
  const { checkModelCapability } = useCheckModelCapability();
  const { openExternalLink } = useOpenExternalLink();
  const [form] = Form.useForm();
  const { createAgentProfile, loading: createLoading } =
    useCreateAgentProfile();
  const { updateAgentProfile, loading: updateLoading } =
    useUpdateAgentProfile();
  const { getListAgentSkill } = useGetListAgentSkill();
  const { getListNodeEndpointGroup } = useGetListNodeEndpointGroup();
  const { getListCampaignProfile } = useGetListCampaignProfile();
  const {
    getAgentProfileEncryptKey,
    encryptKey: fetchedEncryptKey,
    loading: isFetchingEncryptKey,
  } = useGetAgentProfileEncryptKey();

  const watchedCampaignId = Form.useWatch("campaignId", form);
  const watchedIsAllWallet = Form.useWatch("isAllWallet", form);
  const listWalletId = Form.useWatch("profileIds", form) || [];
  const chainKey = Form.useWatch("chainKey", form) || "";
  const listToolKey = Form.useWatch("allowedBaseTools", form) || [];
  const listSkillId = Form.useWatch("allowedSkillIds", form) || [];

  const isEdit = Boolean(profile?.id);
  const isWorkflowAgent = Boolean(profile?.isWorkflowAgent);
  const loading = createLoading || updateLoading;

  useEffect(() => {
    if (open) {
      getListAgentSkill({ page: 1, pageSize: 100 });
      getListNodeEndpointGroup({ page: 1, pageSize: 1000 });
    }
  }, [open]);

  useEffect(() => {
    const allowedBaseTools = profile?.allowedBaseTools || [];
    const allowedSkillIds = profile?.allowedSkillIds || [];
    const provider = profile?.llmProvider || LLMProvider.CLAUDE;
    const llmModel =
      profile?.llmModel || getDefaultModelForProvider(provider, preference);

    setLlmProvider(provider);
    setEncryptKeyValue("");
    setToolOpen(false);
    form.setFieldsValue({
      name: profile?.name,
      description: profile?.description || "",
      llmModel,
      systemPrompt: profile?.systemPrompt || "",
      allowedBaseTools,
      allowedSkillIds,
      isActive: Boolean(profile?.isActive),
      chainKey: profile?.chainKey,
      nodeEndpointGroupId: profile?.nodeEndpointGroupId,
      campaignId: profile?.campaignId,
      profileIds: profile?.profileIds || [],
      isAllWallet: Boolean(profile?.isAllWallet),
      maxConcurrentTasks: profile?.maxConcurrentTasks || 3,
      encryptKey: undefined,
    });
  }, [profile, open]);

  useEffect(() => {
    if (!watchedCampaignId || watchedCampaignId !== profile?.campaignId) {
      form.setFieldValue("profileIds", []);
    }
    setEncryptKeyValue("");
    if (watchedCampaignId && profile?.hasEncryptKey && profile?.id) {
      getAgentProfileEncryptKey(profile.id);
    }
  }, [watchedCampaignId, profile?.id]);

  useEffect(() => {
    if (isFetchingEncryptKey || !fetchedEncryptKey) {
      return;
    }
    setEncryptKeyValue(fetchedEncryptKey);
  }, [isFetchingEncryptKey, fetchedEncryptKey]);

  useEffect(() => {
    if (watchedCampaignId) {
      getListCampaignProfile({
        page: 1,
        pageSize: 100,
        campaignId: watchedCampaignId,
        encryptKey: encryptKeyValue || undefined,
      });
    }
  }, [watchedCampaignId, encryptKeyValue]);

  const onChangeProvider = (newProvider: string) => {
    setLlmProvider(newProvider);
    form.setFieldValue(
      "llmModel",
      getDefaultModelForProvider(newProvider, preference),
    );
  };

  const onChangeChain = () => {
    form.setFieldValue("nodeEndpointGroupId", null);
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

  const onChangeEncryptKey = (value: string) => {
    setEncryptKeyValue(value);
  };

  const filteredNodeProviders = useMemo(() => {
    const chainConfig =
      _.find(listChainConfig, { dexscreenerKey: chainKey }) || null;
    const chainType = chainConfig?.isEvm ? CHAIN_TYPE.EVM : CHAIN_TYPE.SOLANA;

    return (listNodeEndpointGroup || []).filter(
      (item) => item?.chainType === chainType,
    );
  }, [listNodeEndpointGroup, chainKey]);

  const onSubmit = async () => {
    try {
      const values = await form.validateFields();

      // trigger in background
      if (values.llmModel) {
        checkModelCapability(values.llmModel, llmProvider as LLMProvider);
      }

      const data: Partial<IAgentProfile> = {
        name: values.name,
        description: values.description || "",
        llmProvider,
        llmModel: values.llmModel || "",
        systemPrompt: values.systemPrompt || "",
        allowedBaseTools: values.allowedBaseTools || [],
        allowedSkillIds: values.allowedSkillIds || [],
        // Main Agent and Workflow Agent are always active
        isActive:
          profile?.isMainAgent || isWorkflowAgent
            ? true
            : Boolean(values.isActive),
        chainKey: values?.chainKey || null,
        nodeEndpointGroupId: values?.nodeEndpointGroupId || null,
        campaignId: values?.campaignId || null,
        profileIds: values?.profileIds || [],
        isAllWallet: Boolean(values.isAllWallet),
        maxConcurrentTasks: values.maxConcurrentTasks,
        encryptKey: encryptKeyValue || undefined,
      };

      if (isWorkflowAgent) {
        delete data.chainKey;
        delete data.nodeEndpointGroupId;
        delete data.campaignId;
        delete data.profileIds;
        delete data.isAllWallet;
        delete data.encryptKey;
        delete data.maxConcurrentTasks;
      }

      if (isEdit && profile?.id) {
        updateAgentProfile({
          ...data,
          id: profile.id,
        } as IAgentProfile);
      } else {
        createAgentProfile(data);
      }

      onClose();
    } catch {}
  };

  // Example: "3 tools · All skills". An empty list means everything is allowed
  const getToolAndSkillSummary = () => {
    let toolText = translate("agent.allTools");
    if (listToolKey.length === 1) {
      toolText = `1 ${translate("agent.toolUnit")}`;
    } else if (listToolKey.length > 1) {
      toolText = `${listToolKey.length} ${translate("agent.toolsUnit")}`;
    }

    let skillText = translate("agent.allSkills");
    if (listSkillId.length === 1) {
      skillText = `1 ${translate("agent.skillUnit")}`;
    } else if (listSkillId.length > 1) {
      skillText = `${listSkillId.length} ${translate("agent.skillsUnit")}`;
    }

    return `${toolText} · ${skillText}`;
  };

  return (
    <Modal
      title={
        isEdit
          ? translate("agent.editProfile")
          : translate("agent.createProfile")
      }
      open={open}
      onCancel={onClose}
      mask={{ closable: false }}
      onOk={onSubmit}
      okText={isEdit ? translate("button.update") : translate("button.create")}
      cancelText={translate("cancel")}
      confirmLoading={loading}
      width="110rem"
      destroyOnHidden
      style={{ top: "5rem" }}
    >
      <Form layout="vertical" form={form} style={{ marginTop: "2rem" }}>
        <Row gutter={24}>
          <Col span={12}>
            <Form.Item
              label={`${translate("agent.profileName")}:`}
              name="name"
              rules={[
                { required: true, message: translate("form.requiredField") },
              ]}
            >
              <Input
                placeholder={translate("agent.enterProfileName")}
                className="custom-input"
                size="large"
              />
            </Form.Item>

            <Form.Item
              label={`${translate("description")}:`}
              name="description"
              tooltip={
                isWorkflowAgent
                  ? undefined
                  : translate("agent.profileDescTooltip")
              }
            >
              <TextArea
                placeholder={translate("agent.enterProfileDesc")}
                rows={3}
                className="custom-input"
              />
            </Form.Item>

            {!isWorkflowAgent && (
              <Form.Item
                label={`${translate("agent.maxConcurrentTasks")}:`}
                name="maxConcurrentTasks"
                tooltip={translate("agent.maxConcurrentTasksTooltip")}
              >
                <InputNumber
                  placeholder={translate("agent.maxConcurrentTasksPlaceholder")}
                  className="custom-input"
                  size="large"
                  min={1}
                  style={{ width: "100%" }}
                />
              </Form.Item>
            )}

            {!isWorkflowAgent && (
              <SectionCard
                title={translate("agent.walletAndNetwork")}
                description={translate("agent.walletAndNetworkDescription")}
              >
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item
                      label={`${translate("agent.chain")}:`}
                      name="chainKey"
                    >
                      <Select
                        size="large"
                        className="custom-select"
                        placeholder={translate("workflow.selectChain")}
                        onChange={onChangeChain}
                        showSearch
                        allowClear
                        options={listChainConfig.map((config) => ({
                          value: config.dexscreenerKey,
                          label: config.chainName,
                          logo: config.logo,
                          chainId: config.chainId,
                          isEvm: config.isEvm,
                        }))}
                        optionRender={(option) => (
                          <ChainWrapper>
                            <img src={option.data.logo} alt="" />
                            <OptionWrapper>
                              <div className="name">{option.label}</div>
                              {option.data.isEvm && (
                                <div className="description">
                                  Chain ID: {option.data.chainId}
                                </div>
                              )}
                            </OptionWrapper>
                          </ChainWrapper>
                        )}
                        labelRender={(option) => {
                          if (!option.value) {
                            return null;
                          }
                          const config = listChainConfig.find(
                            (item) => item.dexscreenerKey === option.value,
                          );
                          if (!config) {
                            return null;
                          }
                          return (
                            <ChainWrapper>
                              <img src={config.logo} alt="" />
                              <span>{config.chainName}</span>
                            </ChainWrapper>
                          );
                        }}
                      />
                    </Form.Item>
                  </Col>

                  <Col span={12}>
                    <Form.Item
                      label={`${translate("nodeEndpoint.group")}:`}
                      name="nodeEndpointGroupId"
                    >
                      <Select
                        size="large"
                        className="custom-select"
                        placeholder={translate("nodeEndpoint.groupPlaceholder")}
                        showSearch
                        allowClear
                        disabled={!chainKey}
                        options={filteredNodeProviders.map(
                          (group: INodeEndpointGroup) => {
                            const groupChainConfig = _.find(
                              getChainConfig(locale),
                              {
                                key: group?.chainType || CHAIN_TYPE.EVM,
                              },
                            ) as IChainConfig;
                            return {
                              value: group.id,
                              label: group.name,
                              chainImage: groupChainConfig?.image,
                              totalNodeEndpoint: group.totalNodeEndpoint,
                            };
                          },
                        )}
                        optionRender={(option) => (
                          <ChainWrapper>
                            {option.data.chainImage && (
                              <img src={option.data.chainImage} alt="" />
                            )}
                            <OptionWrapper>
                              <div className="name">{option.label}</div>
                              <div className="description">
                                {option.data.totalNodeEndpoint || 0} nodes
                              </div>
                            </OptionWrapper>
                          </ChainWrapper>
                        )}
                        labelRender={(option) => {
                          if (!option.value) {
                            return null;
                          }
                          const group = filteredNodeProviders.find(
                            (item) => item.id === option.value,
                          );
                          const groupChainConfig = _.find(
                            getChainConfig(locale),
                            {
                              key: group?.chainType || CHAIN_TYPE.EVM,
                            },
                          ) as IChainConfig;
                          return (
                            <ChainWrapper>
                              {groupChainConfig?.image && (
                                <img src={groupChainConfig.image} alt="" />
                              )}
                              <span>{option.label}</span>
                            </ChainWrapper>
                          );
                        }}
                      />
                    </Form.Item>
                  </Col>
                </Row>

                <Form.Item
                  label={`${translate("sidebar.campaign")}:`}
                  name="campaignId"
                >
                  <Select
                    size="large"
                    className="custom-select"
                    placeholder={translate("schedule.selectCampaign")}
                    showSearch
                    optionFilterProp="label"
                    optionLabelProp="label"
                    allowClear
                  >
                    {(listCampaign || []).map((campaign: ICampaign) => (
                      <Option
                        key={campaign.id}
                        value={campaign.id}
                        label={campaign.name}
                      >
                        <OptionWrapper>
                          <div className="content">
                            <div className="name">
                              {campaign.name || EMPTY_STRING}
                            </div>
                            <div className="description">
                              {campaign.note || EMPTY_STRING}
                            </div>
                          </div>
                        </OptionWrapper>
                      </Option>
                    ))}
                  </Select>
                </Form.Item>

                <SwitchRow
                  name="isAllWallet"
                  title={translate("agent.useAllWallet")}
                  description={
                    watchedCampaignId
                      ? translate("agent.useAllWalletDescription")
                      : translate("agent.selectCampaignFirst")
                  }
                  isDisabled={!watchedCampaignId}
                  hasFieldBelow={
                    Boolean(watchedCampaignId) && !watchedIsAllWallet
                  }
                />

                {watchedCampaignId && !watchedIsAllWallet && (
                  <Form.Item
                    name="profileIds"
                    extra={
                      listWalletId.length > 0
                        ? undefined
                        : translate("agent.noWalletChosen")
                    }
                  >
                    <Select
                      mode="multiple"
                      size="large"
                      className="custom-select"
                      placeholder={translate("agent.selectWalletProfiles")}
                      showSearch
                      optionFilterProp="label"
                      optionLabelProp="label"
                      allowClear
                    >
                      {(listCampaignProfile || []).map(
                        (campaignProfile: ICampaignProfile) => {
                          const isWalletDecrypted =
                            campaignProfile?.wallet &&
                            !campaignProfile?.wallet?.isEncrypted;
                          const walletAddress = isWalletDecrypted
                            ? campaignProfile?.wallet?.address || ""
                            : "";
                          const portfolioApp =
                            campaignProfile?.walletGroup?.portfolioApp || "";

                          return (
                            <Option
                              key={campaignProfile.id}
                              value={campaignProfile.id}
                              label={campaignProfile.name}
                            >
                              <OptionWrapper>
                                <div className="content">
                                  <div className="name">
                                    {campaignProfile.name}
                                  </div>

                                  {isWalletDecrypted ? (
                                    <div className="description">
                                      <span>{walletAddress}</span>
                                      <Tooltip
                                        title={translate("copy")}
                                        placement="top"
                                      >
                                        {copiedAddress === walletAddress ? (
                                          <div className="copy-icon copied">
                                            <CheckIcon />
                                          </div>
                                        ) : (
                                          <div
                                            className="copy-icon icon-motion"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onCopyAddress(walletAddress);
                                            }}
                                          >
                                            <CopyIcon />
                                          </div>
                                        )}
                                      </Tooltip>

                                      {portfolioApp && walletAddress && (
                                        <PortfolioAppWrapper
                                          onClick={(e: React.MouseEvent) => {
                                            e.stopPropagation();
                                            onViewPortfolio(
                                              walletAddress,
                                              portfolioApp,
                                            );
                                          }}
                                        >
                                          <div className="icon">
                                            <img
                                              src={getPortfolioAppImg(
                                                portfolioApp,
                                              )}
                                              alt=""
                                            />
                                          </div>
                                        </PortfolioAppWrapper>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="description">
                                      {campaignProfile.note || EMPTY_STRING}
                                    </div>
                                  )}
                                </div>
                              </OptionWrapper>
                            </Option>
                          );
                        },
                      )}
                    </Select>
                  </Form.Item>
                )}

                <EncryptKeyWrapper>
                  <Form.Item
                    label={`${translate("wallet.encryptKey")}:`}
                    tooltip={translate("agent.encryptKeyTooltip")}
                  >
                    <PasswordInput
                      name="encryptKey"
                      placeholder={
                        isEdit
                          ? translate("agent.encryptKeyEditPlaceholder")
                          : translate("agent.encryptKeyPlaceholder")
                      }
                      extendClass="agentEncryptKey"
                      onChange={onChangeEncryptKey}
                      initialValue={profile?.hasEncryptKey ? "•" : ""}
                      shouldHideValue={true}
                    />
                  </Form.Item>
                </EncryptKeyWrapper>
              </SectionCard>
            )}
          </Col>

          <Col span={12}>
            <SectionCard
              title={translate("agent.aiModel")}
              description={translate("agent.aiModelDescription")}
            >
              <Form.Item label={`${translate("agent.llmProvider")}:`}>
                <LlmProviderPicker
                  value={llmProvider}
                  onChange={onChangeProvider}
                  preference={preference}
                />
              </Form.Item>

              <Form.Item
                label={`${translate("agent.llmModel")}:`}
                name="llmModel"
                tooltip={translate("agent.llmModelTooltip")}
                rules={[
                  { required: true, message: translate("form.requiredField") },
                ]}
              >
                <Input className="custom-input" size="large" />
              </Form.Item>

              {!profile?.isMainAgent && (
                <Form.Item
                  label={`${translate(
                    isWorkflowAgent
                      ? "agent.customInstructions"
                      : "agent.systemPrompt",
                  )}:`}
                  name="systemPrompt"
                  extra={
                    isWorkflowAgent
                      ? translate("agent.customInstructionsHelp")
                      : undefined
                  }
                >
                  <TextArea
                    placeholder={translate(
                      isWorkflowAgent
                        ? "agent.customInstructionsPlaceholder"
                        : "agent.systemPromptPlaceholder",
                    )}
                    rows={7}
                    className="custom-input"
                  />
                </Form.Item>
              )}
            </SectionCard>

            <SectionCard
              title={translate("agent.toolAndSkill")}
              description={translate("agent.toolAndSkillDescription")}
              summary={getToolAndSkillSummary()}
              isOpen={isToolOpen}
              setOpen={setToolOpen}
            >
              <Form.Item
                label={`${translate("agent.allowedTools")}:`}
                name="allowedBaseTools"
                tooltip={translate("agent.emptyMeansAllTools")}
              >
                <Select
                  mode="multiple"
                  size="large"
                  className="custom-select"
                  placeholder={translate("agent.selectTools")}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  optionLabelProp="label"
                >
                  {BASE_TOOL_REGISTRY.map((tool) => (
                    <Option key={tool.key} value={tool.key} label={tool.name}>
                      <OptionWrapper>
                        <div className="name">{tool.name}</div>
                        <div className="description">{tool.description}</div>
                      </OptionWrapper>
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                label={`${translate("agent.skills")}:`}
                name="allowedSkillIds"
                tooltip={translate("agent.emptyMeansAllSkills")}
              >
                <Select
                  mode="multiple"
                  size="large"
                  className="custom-select"
                  placeholder={translate("agent.selectSkills")}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  optionLabelProp="label"
                >
                  {(listAgentSkill || []).map((skill: IAgentSkill) => (
                    <Option key={skill.id} value={skill.id} label={skill.name}>
                      <OptionWrapper>
                        <div className="name">{skill.name}</div>
                        {skill.description && (
                          <div className="description">{skill.description}</div>
                        )}
                      </OptionWrapper>
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </SectionCard>

            {!profile?.isMainAgent && !isWorkflowAgent && (
              <SwitchWrapper>
                <SwitchCard
                  name="isActive"
                  title={translate("agent.isActive")}
                  description={translate("agent.isActiveDescription")}
                />
              </SwitchWrapper>
            )}
          </Col>
        </Row>
      </Form>
    </Modal>
  );
};

export default connect((state: RootState) => ({
  listCampaign: state?.Campaign?.listCampaign || [],
  listAgentSkill: state?.AgentSkill?.listAgentSkill || [],
  listNodeEndpointGroup: state?.NodeEndpointGroup?.listNodeEndpointGroup || [],
  listCampaignProfile: state?.CampaignProfile?.listCampaignProfile || [],
  preference: state?.Preference?.preference || null,
}))(ModalAgentProfile);
