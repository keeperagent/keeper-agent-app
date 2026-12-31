import { useEffect, useRef, useState } from "react";
import { connect } from "react-redux";
import { useSearchParams } from "react-router-dom";
import PanelSplitter from "@/component/PanelSplitter";
import { RootState } from "@/redux/store";
import {
  useTranslation,
  useGetListAgentProfile,
  useGetOneAgentProfile,
} from "@/hook";
import { IAgentProfile } from "@/electron/type";
import { actSetPageName } from "@/redux/layout";
import {
  AGENT_LAYOUT_MODE,
  actSetSplitPercent,
  actSetChatListWidth,
  actSaveSelectedAgentProfile,
} from "@/redux/agent";
import { PageWrapper } from "./style";
import TokenChart from "./TokenChart";
import AgentView from "./AgentView";
import AgentChatList from "./AgentChatList";
import ChatLayout from "./ChatLayout";

const DEFAULT_SPLIT_PERCENT = 50;
const MIN_SPLIT_PERCENT = 20;
const MAX_SPLIT_PERCENT = 80;

const getChartPercent = (sizes: number[]): number => {
  const total = (sizes[0] || 0) + (sizes[1] || 0);
  if (!total) {
    return DEFAULT_SPLIT_PERCENT;
  }
  const percent = ((sizes[0] || 0) / total) * 100;
  return Math.min(MAX_SPLIT_PERCENT, Math.max(MIN_SPLIT_PERCENT, percent));
};

const DEFAULT_CHAT_LIST_WIDTH = 280;
const MIN_CHAT_LIST_WIDTH = 220;
const MAX_CHAT_LIST_WIDTH = 480;

const clampChatListWidth = (width: number): number =>
  Math.min(MAX_CHAT_LIST_WIDTH, Math.max(MIN_CHAT_LIST_WIDTH, width));

const toPanelSizes = (chartPercent: number): string[] => [
  `${chartPercent}%`,
  `${100 - chartPercent}%`,
];

const ChatView = (props: any) => {
  const {
    agentTopic,
    actSetPageName,
    layoutMode,
    splitPercent,
    actSetSplitPercent,
    actSetChatListWidth,
    chatListWidth,
    selectedAgentProfile,
    listAgentProfile,
    setEncryptKey,
    encryptKey,
    modelPicker,
  } = props;

  const [listPanelSizes, setListPanelSizes] = useState<(number | string)[]>([
    chatListWidth || DEFAULT_CHAT_LIST_WIDTH,
  ]);

  const [panelSizes, setPanelSizes] = useState<(number | string)[]>(
    toPanelSizes(splitPercent || DEFAULT_SPLIT_PERCENT),
  );

  const { translate } = useTranslation();
  const { getListAgentProfile, loading: isProfileSearchLoading } =
    useGetListAgentProfile();
  const { getOneAgentProfile, data: fetchedAgentProfile } =
    useGetOneAgentProfile();
  const searchProfileTimeoutRef = useRef<any>(null);
  const hasValidatedRef = useRef(false);
  const [searchParams] = useSearchParams();
  const agentProfileIdFromUrl =
    Number(searchParams.get("agentProfileId")) || null;

  useEffect(() => {
    getListAgentProfile({ page: 1, pageSize: 30, isActive: true });
  }, []);

  useEffect(() => {
    actSetPageName?.(translate("sidebar.askAgent"));
  }, [translate, actSetPageName]);

  useEffect(() => {
    if (!listAgentProfile?.length || hasValidatedRef.current) {
      return;
    }
    hasValidatedRef.current = true;

    if (agentProfileIdFromUrl) {
      getOneAgentProfile(agentProfileIdFromUrl);
      return;
    }

    if (selectedAgentProfile?.id) {
      const isInList = listAgentProfile.some(
        (profile: IAgentProfile) => profile?.id === selectedAgentProfile?.id,
      );
      if (!isInList) {
        getOneAgentProfile(selectedAgentProfile.id);
      }
      return;
    }

    fallbackToMainProfile();
  }, [listAgentProfile]);

  useEffect(() => {
    if (!fetchedAgentProfile) {
      return;
    }
    if (fetchedAgentProfile.isActive) {
      props.actSaveSelectedAgentProfile(fetchedAgentProfile);
    } else {
      fallbackToMainProfile();
    }
  }, [fetchedAgentProfile]);

  const fallbackToMainProfile = () => {
    const mainProfile = (listAgentProfile || []).find(
      (profile: IAgentProfile) => profile.isMainAgent,
    );
    props.actSaveSelectedAgentProfile(
      mainProfile || listAgentProfile?.[0] || null,
    );
  };

  const onSearchProfile = (text: string) => {
    if (searchProfileTimeoutRef.current) {
      clearTimeout(searchProfileTimeoutRef.current);
    }

    searchProfileTimeoutRef.current = setTimeout(() => {
      getListAgentProfile({
        page: 1,
        pageSize: 30,
        searchText: text,
        isActive: true,
      });
    }, 200);
  };

  useEffect(() => {
    setPanelSizes(toPanelSizes(splitPercent || DEFAULT_SPLIT_PERCENT));
  }, [splitPercent]);

  const onResizeEnd = (sizes: number[]) => {
    const chartPercent = getChartPercent(sizes);
    setPanelSizes(toPanelSizes(chartPercent));
    actSetSplitPercent?.(chartPercent);
  };

  useEffect(() => {
    setListPanelSizes([chatListWidth || DEFAULT_CHAT_LIST_WIDTH]);
  }, [chatListWidth]);

  const onListResizeEnd = (sizes: number[]) => {
    const width = clampChatListWidth(sizes[0] || DEFAULT_CHAT_LIST_WIDTH);
    setListPanelSizes([width]);
    actSetChatListWidth?.(width);
  };

  const onResetChatListWidth = () => {
    setListPanelSizes([DEFAULT_CHAT_LIST_WIDTH]);
    actSetChatListWidth?.(DEFAULT_CHAT_LIST_WIDTH);
  };

  const onResetSplit = () => {
    setPanelSizes(toPanelSizes(DEFAULT_SPLIT_PERCENT));
    actSetSplitPercent?.(DEFAULT_SPLIT_PERCENT);
  };

  const isChatOnly = layoutMode === AGENT_LAYOUT_MODE.CHAT_OPTIMIZE;

  const renderChatPanel = () => (
    <div className="right-wrapper">
      <div className="agent-view-wrapper">
        {agentTopic.openChat && (
          <AgentView
            key={agentTopic.openChat.key}
            agentTopic={agentTopic}
            encryptKey={encryptKey}
            setEncryptKey={setEncryptKey}
            onSearchProfile={onSearchProfile}
            isProfileSearchLoading={isProfileSearchLoading}
            modelPicker={modelPicker}
          />
        )}
      </div>
    </div>
  );

  return (
    <PageWrapper>
      <title>{translate("sidebar.askAgent")}</title>

      {isChatOnly ? (
        <PanelSplitter
          hasBorderLine
          className="main-splitter"
          onResize={setListPanelSizes}
          onResizeEnd={onListResizeEnd}
          onDraggerDoubleClick={onResetChatListWidth}
        >
          <PanelSplitter.Panel
            size={listPanelSizes[0]}
            min={MIN_CHAT_LIST_WIDTH}
            max={MAX_CHAT_LIST_WIDTH}
          >
            <div className="chat-list-wrapper">
              <AgentChatList agentTopic={agentTopic} />
            </div>
          </PanelSplitter.Panel>

          <PanelSplitter.Panel className="chat-panel">
            <ChatLayout encryptKey={encryptKey}>{renderChatPanel()}</ChatLayout>
          </PanelSplitter.Panel>
        </PanelSplitter>
      ) : (
        <PanelSplitter
          className="main-splitter"
          onResize={setPanelSizes}
          onResizeEnd={onResizeEnd}
          onDraggerDoubleClick={onResetSplit}
        >
          <PanelSplitter.Panel
            className="chart-panel"
            size={panelSizes[0]}
            min={`${MIN_SPLIT_PERCENT}%`}
            max={`${MAX_SPLIT_PERCENT}%`}
          >
            <div className="chart-wrapper">
              <TokenChart />
            </div>
          </PanelSplitter.Panel>

          <PanelSplitter.Panel className="chat-panel" size={panelSizes[1]}>
            {renderChatPanel()}
          </PanelSplitter.Panel>
        </PanelSplitter>
      )}
    </PageWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    layoutMode: state?.Agent?.layoutMode,
    splitPercent: state?.Agent?.splitPercent,
    chatListWidth: state?.Agent?.chatListWidth,
    selectedAgentProfile: state?.Agent?.selectedAgentProfile || null,
    listAgentProfile: state?.AgentProfile?.listAgentProfile || [],
  }),
  {
    actSetPageName,
    actSetSplitPercent,
    actSetChatListWidth,
    actSaveSelectedAgentProfile,
  },
)(ChatView);
