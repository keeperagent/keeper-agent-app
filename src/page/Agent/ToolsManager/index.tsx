import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { IPreference } from "@/electron/type";
import { useUpdatePreference } from "@/hook/preference";
import { useTranslation } from "@/hook";
import {
  BASE_TOOL_REGISTRY,
  BASE_TOOL_GROUP_LABELS,
  BaseToolGroup,
  BaseToolRegistryItem,
} from "@/electron/agentCore/baseTool/registry";
import ToolItem from "./ToolItem";
import { Wrapper } from "./style";

const GROUPS: BaseToolGroup[] = [
  BaseToolGroup.AGENT_ORCHESTRATION,
  BaseToolGroup.AGENT_TASK_MANAGEMENT,
  BaseToolGroup.TRANSACTION,
  BaseToolGroup.CODE_EXECUTION,
  BaseToolGroup.WORKFLOW,
  BaseToolGroup.SCHEDULER,
  BaseToolGroup.RESEARCH,
  BaseToolGroup.VISUALIZATION,
];

const ToolsManager = (props: { preference: IPreference | null }) => {
  const { preference } = props;
  const { updatePreference, loading } = useUpdatePreference();
  const { translate } = useTranslation();

  const disabledTools: string[] = preference?.disabledTools || [];
  const disabledSet = new Set(disabledTools);

  const isToolOn = (tool: BaseToolRegistryItem) =>
    Boolean(tool.locked) || !disabledSet.has(tool.key);

  // Example: "4 of 5 on", or "Always on" when no tool can be turned off
  const getGroupStatus = (tools: BaseToolRegistryItem[]) => {
    if (tools.every((tool) => tool.locked)) {
      return translate("agent.toolAlwaysOn");
    }

    const totalOn = tools.filter(isToolOn).length;
    return `${totalOn} ${translate("agent.toolOf")} ${tools.length} ${translate("agent.toolOn")}`;
  };

  const onToggle = (toolKey: string, checked: boolean) => {
    if (!preference) {
      return;
    }

    const next = checked
      ? disabledTools.filter((key) => key !== toolKey)
      : [...disabledTools, toolKey];
    // sends only the changed setting: sending all of them restarts the MCP server
    updatePreference({ disabledTools: next }, true);
  };

  return (
    <Wrapper>
      {GROUPS.map((group) => {
        const tools = BASE_TOOL_REGISTRY.filter((tool) => tool.group === group);

        return (
          <div key={group} className="group">
            <div className="group-header">
              <span className="group-title">
                {BASE_TOOL_GROUP_LABELS[group]}
              </span>
              <span className="group-status">{getGroupStatus(tools)}</span>
            </div>

            <div className="group-items">
              {tools.map((tool) => (
                <ToolItem
                  key={tool.key}
                  tool={tool}
                  enabled={isToolOn(tool)}
                  loading={loading}
                  onToggle={onToggle}
                />
              ))}
            </div>
          </div>
        );
      })}
    </Wrapper>
  );
};

export default connect((state: RootState) => ({
  preference: state?.Preference?.preference || null,
}))(ToolsManager);
