import { Form, Button, Input, message } from "antd";
import { useEffect } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import {
  useUpdatePreference,
  useTranslation,
  useCheckModelCapability,
} from "@/hook";
import { useCheckClaudeCLIAvailable } from "@/hook/preference";
import { IPreference, LLMProvider } from "@/electron/type";
import { PasswordInput } from "@/component/Input";
import { DEFAULT_LLM_MODELS } from "@/electron/constant";
import { ProviderLabel } from "@/page/Setting/ProviderLabel";
import SettingGroup from "@/page/Setting/SettingGroup";
import SwitchRow from "@/component/SwitchRow";

type IProps = {
  preference: IPreference | null;
};

const AnthropicSetting = (props: IProps) => {
  const { preference } = props;
  const [form] = Form.useForm();
  const { translate } = useTranslation();
  const { updatePreference, loading, isSuccess } = useUpdatePreference();
  const { checkModelCapability } = useCheckModelCapability();
  const { checkClaudeCLIAvailable } = useCheckClaudeCLIAvailable();

  useEffect(() => {
    form.setFieldsValue({
      anthropicApiKey: preference?.anthropicApiKey,
      anthropicModel: preference?.anthropicModel,
      anthropicBackgroundModel: preference?.anthropicBackgroundModel,
    });
  }, [preference]);

  useEffect(() => {
    if (!loading && isSuccess) {
      message.success(translate("updateSuccess"));
    }
  }, [loading, isSuccess]);

  const onToggleClaudeCLI = async (checked: boolean) => {
    if (checked) {
      const available = await checkClaudeCLIAvailable();
      if (!available) {
        message.error(translate("setting.useClaudeCLINotAvailable"));
        return;
      }
    }
    updatePreference({ id: preference?.id, useClaudeCLI: checked }, true);
  };

  const onSubmitForm = async () => {
    try {
      const { anthropicApiKey, anthropicModel, anthropicBackgroundModel } =
        await form.validateFields([
          "anthropicApiKey",
          "anthropicModel",
          "anthropicBackgroundModel",
        ]);

      if (anthropicModel) {
        checkModelCapability(anthropicModel, LLMProvider.CLAUDE);
      }

      await updatePreference(
        {
          id: preference?.id,
          anthropicApiKey,
          anthropicModel: anthropicModel || "",
          anthropicBackgroundModel: anthropicBackgroundModel || "",
        },
        true,
      );
    } catch {}
  };

  return (
    <SettingGroup
      title={
        <ProviderLabel
          provider={LLMProvider.CLAUDE}
          label={translate("setting.anthropic")}
        />
      }
      description={translate("setting.anthropicDescription")}
    >
      <Form layout="vertical" form={form}>
        <Form.Item
          label={`${translate("setting.apiKey")}:`}
          name="anthropicApiKey"
          tooltip={translate("workflow.anthropicApiKeyTooltip")}
        >
          <PasswordInput
            name="anthropicApiKey"
            placeholder={translate("setting.enterApiKey")}
            extendClass="anthropicApiKey"
          />
        </Form.Item>

        <Form.Item
          label={`${translate("setting.model")}:`}
          name="anthropicModel"
          tooltip={translate("workflow.anthropicModelTooltip")}
        >
          <Input
            className="custom-input"
            placeholder={DEFAULT_LLM_MODELS[LLMProvider.CLAUDE]}
            size="large"
          />
        </Form.Item>

        <Form.Item
          label={`${translate("setting.backgroundModel")}:`}
          name="anthropicBackgroundModel"
          tooltip={translate("workflow.backgroundModelTooltip")}
        >
          <Input
            className="custom-input"
            placeholder="haiku-4-5-20251001"
            size="large"
          />
        </Form.Item>

        <SwitchRow
          name="useClaudeCLI"
          title={translate("setting.useClaudeCLI")}
          description={
            preference?.useClaudeCLI
              ? translate("setting.useClaudeCLIActive")
              : translate("setting.useClaudeCLIDescription")
          }
          isChecked={Boolean(preference?.useClaudeCLI)}
          onChange={onToggleClaudeCLI}
        />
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
)(AnthropicSetting);
