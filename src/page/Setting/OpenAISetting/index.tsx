import { Form, Button, Input, message } from "antd";
import { useEffect } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import {
  useUpdatePreference,
  useTranslation,
  useCheckModelCapability,
} from "@/hook";
import { useCheckCodexCLIAvailable } from "@/hook/preference";
import { IPreference, LLMProvider } from "@/electron/type";
import { PasswordInput } from "@/component/Input";
import { DEFAULT_LLM_MODELS } from "@/electron/constant";
import { ProviderLabel } from "@/page/Setting/ProviderLabel";
import SettingGroup from "@/page/Setting/SettingGroup";
import SwitchRow from "@/component/SwitchRow";

type IProps = {
  preference: IPreference | null;
};

const OpenAISetting = (props: IProps) => {
  const { preference } = props;
  const [form] = Form.useForm();
  const { translate } = useTranslation();
  const { updatePreference, loading, isSuccess } = useUpdatePreference();
  const { checkModelCapability } = useCheckModelCapability();
  const { checkCodexCLIAvailable } = useCheckCodexCLIAvailable();

  useEffect(() => {
    form.setFieldsValue({
      openAIApiKey: preference?.openAIApiKey,
      openAIModel: preference?.openAIModel,
      openAIBackgroundModel: preference?.openAIBackgroundModel,
    });
  }, [preference]);

  useEffect(() => {
    if (!loading && isSuccess) {
      message.success(translate("updateSuccess"));
    }
  }, [loading, isSuccess]);

  const onToggleCodexCLI = async (checked: boolean) => {
    if (checked) {
      const available = await checkCodexCLIAvailable();
      if (!available) {
        message.error(translate("setting.useCodexCLINotAvailable"));
        return;
      }
    }
    updatePreference({ id: preference?.id, useCodexCLI: checked }, true);
  };

  const onSubmitForm = async () => {
    try {
      const { openAIApiKey, openAIModel, openAIBackgroundModel } =
        await form.validateFields([
          "openAIApiKey",
          "openAIModel",
          "openAIBackgroundModel",
        ]);

      if (openAIModel) {
        checkModelCapability(openAIModel, LLMProvider.OPENAI);
      }

      await updatePreference(
        {
          id: preference?.id,
          openAIApiKey,
          openAIModel: openAIModel || "",
          openAIBackgroundModel: openAIBackgroundModel || "",
        },
        true,
      );
    } catch {}
  };

  return (
    <SettingGroup
      title={
        <ProviderLabel
          provider={LLMProvider.OPENAI}
          label={translate("setting.openAI")}
        />
      }
      description={translate("setting.openAIDescription")}
    >
      <Form layout="vertical" form={form}>
        <Form.Item
          label={`${translate("setting.apiKey")}:`}
          name="openAIApiKey"
          tooltip={translate("workflow.openAIApiKeyTooltip")}
        >
          <PasswordInput
            name="openAIApiKey"
            placeholder={translate("setting.enterApiKey")}
            extendClass="openAIApiKey"
          />
        </Form.Item>

        <Form.Item
          label={`${translate("setting.model")}:`}
          name="openAIModel"
          tooltip={translate("workflow.openAIModelTooltip")}
        >
          <Input
            className="custom-input"
            placeholder={DEFAULT_LLM_MODELS[LLMProvider.OPENAI]}
            size="large"
          />
        </Form.Item>

        <Form.Item
          label={`${translate("setting.backgroundModel")}:`}
          name="openAIBackgroundModel"
          tooltip={translate("workflow.backgroundModelTooltip")}
        >
          <Input
            className="custom-input"
            placeholder="gpt-4o-mini"
            size="large"
          />
        </Form.Item>

        <SwitchRow
          name="useCodexCLI"
          title={translate("setting.useCodexCLI")}
          description={
            preference?.useCodexCLI
              ? translate("setting.useCodexCLIActive")
              : translate("setting.useCodexCLIDescription")
          }
          isChecked={Boolean(preference?.useCodexCLI)}
          onChange={onToggleCodexCLI}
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
)(OpenAISetting);
