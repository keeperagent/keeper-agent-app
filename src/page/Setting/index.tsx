import { useEffect, useState } from "react";
import { connect } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { Row, Col, Tabs, Divider } from "antd";
import { useTranslation, useGetPreference } from "@/hook";
import { actSetPageName } from "@/redux/layout";
import { Wrapper } from "./style";
import ConnectTelegram from "./ConnectTelegram";
import ConnectWhatsApp from "./ConnectWhatsApp";
import ImportDatabase from "./ImportDatabase";
import ExportDatabase from "./ExportDatabase";
import Other from "./Other";
import Limit from "./Limit";
import AnthropicSetting from "./AnthropicSetting";
import OpenAISetting from "./OpenAISetting";
import GeminiSetting from "./GeminiSetting";
import WebSearch from "./WebSearch";
import OpenRouterSetting from "./OpenRouterSetting";
import OllamaSetting from "./OllamaSetting";
import KeeperMcp from "./KeeperMcp";
import WorkflowSetting from "./Workflow";

const TAB = {
  GENERAL_SETTING: "GENERAL_SETTING",
  AGENT_SETTING: "AGENT_SETTING",
  KEEPER_MCP: "KEEPER_MCP",
  DATABASE_SETTING: "DATABASE_SETTING",
  WORKFLOW: "WORKFLOW",
};

type SettingSectionProps = {
  label: string;
  children: React.ReactNode;
};

const SettingSection = ({ label, children }: SettingSectionProps) => (
  <div className="form">
    <div className="heading">
      <span>{label}</span>
    </div>

    {children}
  </div>
);

const SettingPage = (props: any) => {
  const { translate } = useTranslation();
  const { getPreference } = useGetPreference();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") || TAB.GENERAL_SETTING,
  );

  useEffect(() => {
    getPreference();
  }, []);

  useEffect(() => {
    props?.actSetPageName(translate("sidebar.preference"));
  }, [translate]);

  const onChangeTab = (key: string) => {
    setActiveTab(key);
  };

  return (
    <Wrapper>
      <title>{translate("sidebar.preference")}</title>

      <div className="tab">
        <Tabs
          onChange={onChangeTab}
          size="small"
          items={[
            {
              key: TAB.GENERAL_SETTING,
              label: translate("setting.general"),
            },
            {
              key: TAB.AGENT_SETTING,
              label: translate("setting.agent"),
            },
            {
              key: TAB.KEEPER_MCP,
              label: translate("setting.keeperMcp"),
            },
            {
              key: TAB.WORKFLOW,
              label: translate("setting.workflow"),
            },
            {
              key: TAB.DATABASE_SETTING,
              label: translate("setting.database"),
            },
          ]}
          activeKey={activeTab}
        />
      </div>

      {activeTab === TAB.GENERAL_SETTING && (
        <Row style={{ width: "100%" }} justify="space-between">
          <Col span={7}>
            <SettingSection label={translate("setting.connectTelegram")}>
              <ConnectTelegram />
            </SettingSection>

            <Divider />

            <SettingSection label={translate("setting.connectWhatsApp")}>
              <ConnectWhatsApp />
            </SettingSection>
          </Col>

          <Col span={7}>
            <SettingSection label={translate("setting.limits")}>
              <Limit />
            </SettingSection>

            <Divider />

            <SettingSection label={translate("setting.otherSetting")}>
              <Other />
            </SettingSection>
          </Col>

          <Col span={7}></Col>
        </Row>
      )}

      {activeTab === TAB.AGENT_SETTING && (
        <Row style={{ width: "100%" }} justify="space-between">
          <Col span={7}>
            <SettingSection label={translate("setting.anthropic")}>
              <AnthropicSetting />
            </SettingSection>

            <Divider />

            <SettingSection label={translate("setting.openAI")}>
              <OpenAISetting />
            </SettingSection>

            <Divider />

            <SettingSection label={translate("setting.gemini")}>
              <GeminiSetting />
            </SettingSection>
          </Col>

          <Col span={7}>
            <SettingSection label={translate("setting.openRouter")}>
              <OpenRouterSetting />
            </SettingSection>

            <Divider />

            <SettingSection label={translate("setting.ollama")}>
              <OllamaSetting />
            </SettingSection>

            <Divider />

            <SettingSection label={translate("setting.webSearch")}>
              <WebSearch />
            </SettingSection>
          </Col>

          <Col span={7}></Col>
        </Row>
      )}

      {activeTab === TAB.DATABASE_SETTING && (
        <Row style={{ width: "100%" }} justify="space-between">
          <Col span={7}>
            <SettingSection label={translate("setting.syncData")}>
              <ImportDatabase />
            </SettingSection>
          </Col>

          <Col span={7}>
            <SettingSection label={translate("setting.exportData")}>
              <ExportDatabase />
            </SettingSection>
          </Col>

          <Col span={7}></Col>
        </Row>
      )}

      {activeTab === TAB.KEEPER_MCP && <KeeperMcp />}

      {activeTab === TAB.WORKFLOW && <WorkflowSetting />}
    </Wrapper>
  );
};

export default connect(() => ({}), { actSetPageName })(SettingPage);
