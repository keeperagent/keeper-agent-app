import { Form, Button, Input, message } from "antd";
import { useEffect } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useUpdatePreference, useTranslation } from "@/hook";
import { IPreference, LLMProvider } from "@/electron/type";
import { PasswordInput } from "@/component/Input";
import { DEFAULT_LLM_MODELS } from "@/electron/constant";
import { ProviderLabel } from "@/page/Setting/ProviderLabel";
import SettingGroup from "@/page/Setting/SettingGroup";

type IProps = {
  preference: IPreference | null;
};

const OpenRouterSetting = (props: IProps) => {
  const { preference } = props;
  const [form] = Form.useForm();
  const { translate } = useTranslation();
  const { updatePreference, loading, isSuccess } = useUpdatePreference();

  useEffect(() => {
    form.setFieldsValue({
      openRouterApiKey: preference?.openRouterApiKey,
      openRouterModel: preference?.openRouterModel,
    });
  }, [preference]);

  useEffect(() => {
    if (!loading && isSuccess) {
      message.success(translate("updateSuccess"));
    }
  }, [loading, isSuccess]);

  const onSubmitForm = async () => {
    try {
      const { openRouterApiKey, openRouterModel } = await form.validateFields([
        "openRouterApiKey",
        "openRouterModel",
      ]);

      await updatePreference(
        {
          id: preference?.id,
          openRouterApiKey,
          openRouterModel: openRouterModel || "",
        },
        true,
      );
    } catch {}
  };

  return (
    <SettingGroup
      title={
        <ProviderLabel
          provider={LLMProvider.OPENROUTER}
          label={translate("setting.openRouter")}
        />
      }
      description={translate("setting.openRouterDescription")}
    >
      <Form layout="vertical" form={form}>
        <Form.Item
          label={`${translate("setting.apiKey")}:`}
          name="openRouterApiKey"
          tooltip={translate("setting.openRouterApiKeyTooltip")}
        >
          <PasswordInput
            name="openRouterApiKey"
            placeholder={translate("setting.enterApiKey")}
            extendClass="openRouterApiKey"
          />
        </Form.Item>

        <Form.Item
          label={`${translate("setting.model")}:`}
          name="openRouterModel"
          tooltip={translate("setting.openRouterModelTooltip")}
        >
          <Input
            className="custom-input"
            placeholder={DEFAULT_LLM_MODELS[LLMProvider.OPENROUTER]}
            size="large"
          />
        </Form.Item>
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
)(OpenRouterSetting);
