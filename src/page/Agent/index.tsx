import {
  lazy,
  Suspense,
  useState,
  useEffect,
  Fragment,
  ReactNode,
} from "react";
import { useSearchParams } from "react-router-dom";
import { connect } from "react-redux";
import { Spin, Tabs } from "antd";
import { RootState } from "@/redux/store";
import {
  actSaveSelectedAgentProfile,
  actSetActiveTab,
  AGENT_LAYOUT_MODE,
  LLMProvider,
} from "@/redux/agent";
import { DEFAULT_LLM_MODELS } from "@/electron/constant";
import { useTranslation } from "@/hook";
import { useAgentReadyStats } from "@/hook/agent";
import { useUpdateAgentProfile } from "@/hook/agentProfile";
import { LLM_PROVIDERS } from "@/config/llmProviders";
import { IAgentProfile } from "@/electron/type";
import AnalyticSkeleton from "@/component/AgentAnalytic/AnalyticSkeleton";
import { Wrapper } from "./style";
import ChatView from "./ChatView";
import BalanceButton from "./ChatView/BalanceButton";
import LayoutSwitch from "./ChatView/LayoutSwitch";
import ModelPicker from "./ChatView/ModelPicker";
import TopicPicker from "./ChatView/TopicPicker";
import { useAgentTopic } from "./ChatView/useAgentTopic";
import ProfileSkeleton from "./AgentProfileManager/ProfileSkeleton";
import ListSkeleton from "./ListSkeleton";
import ToolsSkeleton from "./ToolsManager/ToolsSkeleton";

const AgentAnalytic = lazy(() => import("@/component/AgentAnalytic"));
const AgentProfileManager = lazy(() => import("./AgentProfileManager"));
const McpServerManager = lazy(() => import("./McpServerManager"));
const SkillsManager = lazy(() => import("./SkillsManager"));
const ToolsManager = lazy(() => import("./ToolsManager"));

const TAB = {
  AGENT: "AGENT",
  AGENTS: "AGENTS",
  MCP_SERVER: "MCP_SERVER",
  SKILLS: "SKILLS",
  TOOLS: "TOOLS",
  ANALYTIC: "ANALYTIC",
};

const TAB_SKELETON: Record<string, ReactNode> = {
  [TAB.AGENTS]: <ProfileSkeleton />,
  [TAB.MCP_SERVER]: <ListSkeleton isMcp />,
  [TAB.SKILLS]: <ListSkeleton />,
  [TAB.TOOLS]: <ToolsSkeleton />,
  [TAB.ANALYTIC]: <AnalyticSkeleton />,
};

const AgentPage = (props: any) => {
  const {
    actSaveSelectedAgentProfile,
    actSetActiveTab,
    savedTab,
    layoutMode,
    preference,
    selectedAgentProfile,
  } = props;
  const { translate } = useTranslation();
  const { updateAgentProfile } = useUpdateAgentProfile();
  const agentTopic = useAgentTopic();

  const currentProvider =
    (selectedAgentProfile?.llmProvider as LLMProvider) || LLMProvider.CLAUDE;

  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get("tab");
  const activeTab = tabFromUrl || savedTab || TAB.AGENT;

  const [encryptKey, setEncryptKey] = useState("");
  const [contentReady, setContentReady] = useState(false);
  const [modelByProvider, setModelByProvider] = useState<
    Partial<Record<LLMProvider, string>>
  >({});

  useEffect(() => {
    actSetActiveTab(activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (tabFromUrl) {
      return;
    }
    const updatedParams = new URLSearchParams(searchParams);
    updatedParams.set("tab", activeTab);
    setSearchParams(updatedParams, { replace: true });
  }, [tabFromUrl]);

  useEffect(() => {
    setEncryptKey("");
  }, []);

  useEffect(() => {
    setModelByProvider({});
  }, [selectedAgentProfile?.id]);

  useEffect(() => {
    const timer = setTimeout(() => setContentReady(true), 0);
    return () => clearTimeout(timer);
  }, []);

  useAgentReadyStats(activeTab !== TAB.AGENT);

  const onChangeTab = (key: string) => {
    setSearchParams({ tab: key });
  };

  const onOpenProfileChat = (profile: IAgentProfile) => {
    actSaveSelectedAgentProfile(profile);
    setSearchParams({ tab: TAB.AGENT });
  };

  const resolveModelForProvider = (provider: LLMProvider): string => {
    const providerConfig = LLM_PROVIDERS.find((p) => p.key === provider);
    if (!providerConfig) {
      return DEFAULT_LLM_MODELS[provider];
    }
    return (
      (preference?.[providerConfig.modelField] as string) ||
      DEFAULT_LLM_MODELS[provider]
    );
  };

  const onSelectProvider = (provider: LLMProvider) => {
    if (provider === currentProvider || !selectedAgentProfile) {
      return;
    }
    const savedModelByProvider = {
      ...modelByProvider,
      [currentProvider]:
        selectedAgentProfile.llmModel ||
        resolveModelForProvider(currentProvider),
    };
    setModelByProvider(savedModelByProvider);
    updateAgentProfile({
      ...selectedAgentProfile,
      llmProvider: provider,
      llmModel:
        savedModelByProvider[provider] || resolveModelForProvider(provider),
    });
  };

  const getModelName = (provider: LLMProvider): string => {
    if (provider === currentProvider && selectedAgentProfile?.llmModel) {
      return selectedAgentProfile.llmModel;
    }
    return modelByProvider[provider] || resolveModelForProvider(provider);
  };

  const isChatTab = activeTab === TAB.AGENT;
  const isTradeView =
    isChatTab && layoutMode === AGENT_LAYOUT_MODE.TRADE_OPTIMIZE;

  return (
    <Wrapper
      style={{
        height: activeTab !== TAB.AGENT ? "100%" : "calc(100vh - 6.9rem)",
      }}
    >
      <div className="tab">
        <Tabs
          onChange={onChangeTab}
          size="medium"
          items={[
            {
              key: TAB.AGENT,
              label: translate("agent.tabAgent"),
            },
            {
              key: TAB.AGENTS,
              label: translate("agent.tabAgents"),
            },
            {
              key: TAB.MCP_SERVER,
              label: translate("agent.tabMcpServer"),
            },
            {
              key: TAB.SKILLS,
              label: translate("agent.tabAgentSkill"),
            },
            {
              key: TAB.TOOLS,
              label: translate("agent.tabTools"),
            },
            {
              key: TAB.ANALYTIC,
              label: translate("agent.tabAnalytic"),
            },
          ]}
          activeKey={activeTab}
        />

        {isChatTab && (
          <div className="tab-right">
            {isTradeView && agentTopic.totalTopic > 0 && (
              <TopicPicker agentTopic={agentTopic} />
            )}
            {isTradeView && <BalanceButton encryptKey={encryptKey} />}
            <LayoutSwitch />
          </div>
        )}
      </div>

      {!contentReady ? (
        TAB_SKELETON[activeTab] || (
          <div className="loading-container">
            <Spin size="small" />
          </div>
        )
      ) : (
        <Fragment>
          {activeTab === TAB.AGENT && (
            <ChatView
              agentTopic={agentTopic}
              setEncryptKey={setEncryptKey}
              encryptKey={encryptKey}
              modelPicker={
                <ModelPicker
                  currentProvider={currentProvider}
                  preference={preference}
                  getModelName={getModelName}
                  onSelectProvider={onSelectProvider}
                />
              }
            />
          )}

          {activeTab === TAB.AGENTS && (
            <Suspense fallback={TAB_SKELETON[TAB.AGENTS]}>
              <AgentProfileManager onOpenChat={onOpenProfileChat} />
            </Suspense>
          )}

          {activeTab === TAB.MCP_SERVER && (
            <Suspense fallback={TAB_SKELETON[TAB.MCP_SERVER]}>
              <McpServerManager />
            </Suspense>
          )}

          {activeTab === TAB.SKILLS && (
            <Suspense fallback={TAB_SKELETON[TAB.SKILLS]}>
              <SkillsManager />
            </Suspense>
          )}

          {activeTab === TAB.TOOLS && (
            <Suspense fallback={TAB_SKELETON[TAB.TOOLS]}>
              <ToolsManager />
            </Suspense>
          )}

          {activeTab === TAB.ANALYTIC && (
            <Suspense fallback={TAB_SKELETON[TAB.ANALYTIC]}>
              <AgentAnalytic showToolbar showStatStrip defaultPeriod={7} />
            </Suspense>
          )}
        </Fragment>
      )}
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    savedTab: state?.Agent?.activeTab,
    layoutMode: state?.Agent?.layoutMode,
    preference: state?.Preference?.preference,
    selectedAgentProfile: state?.Agent?.selectedAgentProfile || null,
  }),
  { actSaveSelectedAgentProfile, actSetActiveTab },
)(AgentPage);
