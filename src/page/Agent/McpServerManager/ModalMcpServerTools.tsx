import { useEffect, useState } from "react";
import { Modal, Switch, Table, Tooltip } from "antd";
import { MESSAGE } from "@/electron/constant";
import { useTranslation } from "@/hook/useTranslation";
import { EMPTY_STRING } from "@/config/constant";
import { TotalData } from "@/component";
import EmptyText from "@/component/EmptyText";
import { ToolCell, ParameterText, TooltipText } from "./style";

const MAX_PARAMETER_NAME = 2;

type McpToolInfo = {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
};

// Example: "id, jq_filter +7"
const getParameterText = (tool: McpToolInfo): string => {
  const listName = Object.keys(tool?.inputSchema?.properties || {});
  if (listName.length === 0) {
    return EMPTY_STRING;
  }

  const text = listName.slice(0, MAX_PARAMETER_NAME).join(", ");
  const totalHidden = listName.length - MAX_PARAMETER_NAME;
  return totalHidden > 0 ? `${text} +${totalHidden}` : text;
};

type ModalMcpServerToolsProps = {
  open: boolean;
  serverId: number;
  serverName: string;
  config: string;
  disabledTools: string[];
  onToggleTool: (toolName: string, disabled: boolean) => void;
  onClose: () => void;
};

const ModalMcpServerTools = (props: ModalMcpServerToolsProps) => {
  const {
    open,
    serverId,
    serverName,
    config,
    disabledTools,
    onToggleTool,
    onClose,
  } = props;
  const { translate } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [tools, setTools] = useState<McpToolInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || serverId == null || !serverName || !config) {
      setTools([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    window?.electron?.send(MESSAGE.GET_MCP_SERVER_TOOLS, {
      serverId,
      serverName,
      config,
    });

    const handler = (
      _: any,
      payload: { data?: McpToolInfo[]; error?: string },
    ) => {
      setLoading(false);
      setTools(payload?.data || []);
      setError(payload?.error || null);
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_MCP_SERVER_TOOLS_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, [open, serverId, serverName, config]);

  const columns = [
    {
      title: translate("agent.tool"),
      key: "name",
      render: (_: unknown, row: McpToolInfo) => (
        <ToolCell>
          <div className="name">{row.name || EMPTY_STRING}</div>

          {row.description && (
            <Tooltip
              title={<TooltipText>{row.description}</TooltipText>}
              styles={{
                root: { maxWidth: "60rem" },
                container: { padding: 0 },
              }}
            >
              <div className="description">{row.description}</div>
            </Tooltip>
          )}
        </ToolCell>
      ),
    },
    {
      title: translate("agent.parameters"),
      key: "inputSchema",
      width: "28rem",
      render: (_: unknown, row: McpToolInfo) => {
        const parameterText = getParameterText(row);
        if (parameterText === EMPTY_STRING) {
          return <EmptyText />;
        }

        return (
          <Tooltip
            title={
              <TooltipText>
                {JSON.stringify(row.inputSchema, null, 2)}
              </TooltipText>
            }
            styles={{ root: { maxWidth: "50rem" }, container: { padding: 0 } }}
          >
            <ParameterText>{parameterText}</ParameterText>
          </Tooltip>
        );
      },
    },
    {
      title: translate("agent.toolEnabled"),
      key: "enabled",
      width: "9rem",
      render: (_: unknown, row: McpToolInfo) => {
        const isEnabled = !disabledTools.includes(row.name);
        return (
          <Switch
            size="small"
            checked={isEnabled}
            onChange={(checked) => onToggleTool(row.name, !checked)}
          />
        );
      },
    },
  ];

  // Example: "53 tools. 3 disabled"
  const onShowTotalData = () => {
    const unit =
      tools.length === 1
        ? translate("agent.toolUnit")
        : translate("agent.toolsUnit");
    let text = `${tools.length} ${unit}`;

    const totalDisabled = tools.filter((tool) =>
      disabledTools.includes(tool.name),
    ).length;
    if (totalDisabled > 0) {
      text += `. ${totalDisabled} ${translate("agent.toolDisabledUnit")}`;
    }

    return <TotalData text={text} />;
  };

  return (
    <Modal
      title={`${translate("agent.availableTools")} - ${serverName}`}
      open={open}
      onCancel={onClose}
      footer={null}
      width="120rem"
      destroyOnHidden
      style={{ top: "6rem" }}
    >
      {error && (
        <div style={{ color: "var(--color-error)", marginBottom: 8 }}>
          {error}
        </div>
      )}

      <Table
        size="small"
        loading={loading}
        dataSource={tools}
        columns={columns}
        rowKey="name"
        pagination={{ pageSize: 20, showTotal: onShowTotalData }}
        scroll={{ x: "100rem", y: "60rem" }}
      />
    </Modal>
  );
};

export default ModalMcpServerTools;
