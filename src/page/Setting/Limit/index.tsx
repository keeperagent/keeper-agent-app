import { useEffect } from "react";
import { Button, Form, InputNumber, message } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useTranslation, useUpdatePreference } from "@/hook";
import { IPreference } from "@/electron/type";
import SettingGroup from "@/page/Setting/SettingGroup";

const DEFAULT_MAX_WORKFLOW = 10;
const DEFAULT_MAX_AGENT = 5;

type IProps = {
  preference: IPreference | null;
};

const Limit = (props: IProps) => {
  const { preference } = props;
  const [form] = Form.useForm();
  const { translate } = useTranslation();
  const { updatePreference, loading, isSuccess } = useUpdatePreference();

  useEffect(() => {
    form.setFieldsValue({
      maxBrowsers: preference?.maxBrowsers,
      maxConcurrentWorkflows: preference?.maxConcurrentWorkflows,
      maxBackgroundAgents: preference?.maxBackgroundAgents,
    });
  }, [preference]);

  useEffect(() => {
    if (!loading && isSuccess) {
      message.success(translate("updateSuccess"));
    }
  }, [loading, isSuccess]);

  const onSubmitForm = async () => {
    try {
      const { maxBrowsers, maxConcurrentWorkflows, maxBackgroundAgents } =
        await form.validateFields();
      await updatePreference({
        id: preference?.id,
        maxBrowsers,
        maxConcurrentWorkflows: maxConcurrentWorkflows || DEFAULT_MAX_WORKFLOW,
        maxBackgroundAgents,
      });
    } catch {}
  };

  const listField = [
    {
      name: "maxBrowsers",
      label: translate("setting.maxBrowsers"),
      tooltip: translate("setting.maxBrowsersTooltip"),
      defaultValue: preference?.defaultMaxBrowsers,
    },
    {
      name: "maxConcurrentWorkflows",
      label: translate("setting.maxConcurrentWorkflows"),
      tooltip: translate("setting.maxConcurrentWorkflowsTooltip"),
      defaultValue: DEFAULT_MAX_WORKFLOW,
    },
    {
      name: "maxBackgroundAgents",
      label: translate("setting.maxBackgroundAgents"),
      tooltip: translate("setting.maxBackgroundAgentsTooltip"),
      defaultValue: DEFAULT_MAX_AGENT,
    },
  ];

  return (
    <SettingGroup
      title={translate("setting.limits")}
      description={translate("setting.limitsDescription")}
    >
      <Form layout="vertical" form={form}>
        {listField.map((field) => (
          <Form.Item
            key={field.name}
            name={field.name}
            label={`${field.label}:`}
            tooltip={field.tooltip}
          >
            <InputNumber
              className="custom-input"
              size="large"
              min={1}
              precision={0}
              placeholder={`${field.defaultValue || ""}`}
              style={{ width: "100%" }}
            />
          </Form.Item>
        ))}
      </Form>

      <div className="button">
        <Button type="primary" onClick={onSubmitForm} loading={loading}>
          {translate("save")}
        </Button>
      </div>
    </SettingGroup>
  );
};

export default connect(
  (state: RootState) => ({
    preference: state?.Preference?.preference,
  }),
  {},
)(Limit);
