import { useEffect } from "react";
import { connect } from "react-redux";
import { Form, Input, Modal } from "antd";
import CodeEditor from "@/component/CodeEditor";
import SectionCard from "@/component/SectionCard";
import SwitchCard from "@/component/SwitchCard";
import {
  actSetModalOpenMcpServer,
  actSaveSelectedMcpServer,
} from "@/redux/mcpServer";
import { RootState } from "@/redux/store";
import { useCreateMcpServer, useUpdateMcpServer } from "@/hook/mcpServer";
import { useTranslation } from "@/hook/useTranslation";
import { IMcpServer, MCPServerStatus } from "@/electron/type";
import { FormWrapper } from "./style";

const { TextArea } = Input;

const sampleConfig = `{
  "mcpServers": {
    "coingecko_api": {
      "command": "npx",
      "args": [
        "-y",
        "@coingecko/coingecko-mcp"
      ],
      "env": {
        "COINGECKO_PRO_API_KEY": "your_api_key",
        "COINGECKO_ENVIRONMENT": "pro"
      }
    }
  }
}`;

const getConfigError = (config: string): string => {
  try {
    const parsedConfig = JSON.parse(config);
    const firstServer = Object.values(parsedConfig?.mcpServers || {})[0];
    if (!firstServer || typeof firstServer !== "object") {
      return "agent.noServerInConfig";
    }
    return "";
  } catch {
    return "agent.invalidConfigJson";
  }
};

type JsonEditorProps = {
  value?: string;
  onChange?: (v: string) => void;
};

const ConfigJsonEditor = (props: JsonEditorProps) => {
  const { value, onChange } = props;

  return (
    <CodeEditor
      height="40rem"
      language="json"
      value={value || ""}
      onChange={(v) => onChange?.(v || "")}
      fontSize={14}
    />
  );
};

const ModalMcpServer = (props: any) => {
  const { translate } = useTranslation();
  const { isModalOpen, selectedMcpServer } = props;
  const [form] = Form.useForm();

  const {
    createMcpServer,
    loading: isCreateLoading,
    isSuccess: createSuccess,
  } = useCreateMcpServer();
  const {
    updateMcpServer,
    loading: isUpdateLoading,
    isSuccess: updateSuccess,
  } = useUpdateMcpServer();

  useEffect(() => {
    if (isModalOpen) {
      form.setFieldsValue({
        name: selectedMcpServer?.name || "",
        description: selectedMcpServer?.description || "",
        config: selectedMcpServer?.config?.trim() || sampleConfig,
        isEnabled: selectedMcpServer?.isEnabled || false,
      });
    }
  }, [isModalOpen, form, selectedMcpServer]);

  useEffect(() => {
    if (createSuccess || updateSuccess) {
      props?.actSetModalOpenMcpServer(false);
      props?.actSaveSelectedMcpServer(null);
      form.resetFields();
    }
  }, [createSuccess, updateSuccess]);

  const onCloseModal = () => {
    props?.actSetModalOpenMcpServer(false);
    props?.actSaveSelectedMcpServer(null);
    setTimeout(() => form.resetFields(), 300);
  };

  const validateConfig = async (_rule: unknown, config: string) => {
    const errorKey = getConfigError(config || "");
    if (errorKey) {
      throw new Error(translate(errorKey));
    }
  };

  const onChangeConfig = () => {
    form.setFields([{ name: "config", errors: [] }]);
  };

  const onSubmitForm = async () => {
    try {
      const { name, description, config, isEnabled } =
        await form.validateFields([
          "name",
          "description",
          "config",
          "isEnabled",
        ]);
      const configStr = config?.trim();
      const payload: IMcpServer = {
        name,
        description,
        config: configStr,
        isEnabled: isEnabled ?? true,
        // not in this form, without it the update turns all tools back on
        disabledTools: selectedMcpServer?.disabledTools || [],
        status: MCPServerStatus.DISCONNECTED,
      };

      if (selectedMcpServer?.id) {
        updateMcpServer({ ...payload, id: selectedMcpServer.id } as IMcpServer);
      } else {
        createMcpServer(payload);
      }
    } catch {}
  };

  return (
    <Modal
      title={
        selectedMcpServer
          ? translate("agent.editMcpServer")
          : translate("agent.addMcpServer")
      }
      open={isModalOpen}
      onCancel={onCloseModal}
      onOk={onSubmitForm}
      okText={
        selectedMcpServer
          ? translate("button.update")
          : translate("button.createNew")
      }
      cancelText={translate("cancel")}
      width="60rem"
      mask={{ closable: false }}
      confirmLoading={isCreateLoading || isUpdateLoading}
      style={{ top: "6rem" }}
    >
      <Form layout="vertical" form={form} style={{ marginTop: "2rem" }}>
        <Form.Item
          label={`${translate("agent.serverName")}:`}
          name="name"
          rules={[
            {
              required: true,
              message: translate("form.requiredField"),
            },
          ]}
        >
          <Input
            className="custom-input"
            placeholder={translate("agent.serverNamePlaceholder")}
            size="large"
          />
        </Form.Item>

        <Form.Item
          label={`${translate("agent.description")}:`}
          name="description"
          tooltip={translate("agent.serverDescriptionTooltip")}
        >
          <TextArea
            className="custom-input"
            placeholder={translate("agent.serverDescriptionPlaceholder")}
            rows={2}
            size="large"
          />
        </Form.Item>

        <FormWrapper>
          <SectionCard
            title={translate("agent.config")}
            description={translate("agent.configDescription")}
          >
            <Form.Item
              name="config"
              className="config"
              validateTrigger={[]}
              rules={[{ validator: validateConfig }]}
            >
              <ConfigJsonEditor onChange={onChangeConfig} />
            </Form.Item>
          </SectionCard>

          <SwitchCard
            name="isEnabled"
            title={translate("agent.enabled")}
            description={translate("agent.enabledDescription")}
          />
        </FormWrapper>
      </Form>
    </Modal>
  );
};

export default connect(
  (state: RootState) => ({
    isModalOpen: state?.McpServer?.isModalOpen,
    selectedMcpServer: state?.McpServer?.selectedMcpServer,
  }),
  {
    actSetModalOpenMcpServer,
    actSaveSelectedMcpServer,
  },
)(ModalMcpServer);
