import { Form, Button, message, Input, Divider } from "antd";
import { Fragment, useEffect } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useUpdatePreference, useTranslation } from "@/hook";
import { IPreference } from "@/electron/type";
import SettingGroup from "@/page/Setting/SettingGroup";
import SwitchRow from "@/component/SwitchRow";
import { ScreenCaptureWrapper } from "./style";

type IProps = {
  preference: IPreference | null;
};

const { TextArea } = Input;

const Other = (props: IProps) => {
  const { preference } = props;
  const [form] = Form.useForm();
  const [dflowForm] = Form.useForm();
  const { translate } = useTranslation();

  useEffect(() => {
    form.setFieldsValue({
      jupiterApiKeys: preference?.jupiterApiKeys?.join(","),
    });
    dflowForm.setFieldsValue({
      dflowApiKeys: preference?.dflowApiKeys?.join(","),
    });
  }, [preference]);

  const { updatePreference, loading, isSuccess } = useUpdatePreference();

  useEffect(() => {
    if (!loading && isSuccess) {
      message.success(translate("updateSuccess"));
    }
  }, [loading, isSuccess]);

  const onSubmitForm = async () => {
    try {
      const { jupiterApiKeys } = await form.validateFields(["jupiterApiKeys"]);

      let listJupiterApiKeys = [];
      if (jupiterApiKeys) {
        listJupiterApiKeys = jupiterApiKeys?.split(",");
      }
      await updatePreference({
        id: preference?.id,
        jupiterApiKeys: listJupiterApiKeys,
      });
    } catch {}
  };

  const onSubmitDflowForm = async () => {
    try {
      const { dflowApiKeys } = await dflowForm.validateFields(["dflowApiKeys"]);

      let listDflowApiKeys: string[] = [];
      if (dflowApiKeys) {
        listDflowApiKeys = dflowApiKeys
          .split(",")
          .map((apiKey: string) => apiKey.trim())
          .filter(Boolean);
      }
      await updatePreference({
        id: preference?.id,
        dflowApiKeys: listDflowApiKeys,
      });
    } catch {}
  };

  const onToggleScreenCapture = (isChecked: boolean) => {
    updatePreference({
      id: preference?.id,
      isScreenCaptureProtectionOn: isChecked,
    });
  };

  return (
    <Fragment>
      <SettingGroup
        title={translate("setting.jupiter")}
        description={translate("setting.jupiterDescription")}
      >
        <Form layout="vertical" form={form}>
          <Form.Item
            label={`${translate("setting.apiKeys")}:`}
            name="jupiterApiKeys"
            tooltip={translate("workflow.jupiterApiKeyTooltip")}
          >
            <TextArea
              name="jupiterApiKeys"
              placeholder={translate("setting.apiKeysPlaceholder")}
              className="custom-input"
              rows={2}
            />
          </Form.Item>
        </Form>

        <div className="button">
          <Button type="primary" onClick={onSubmitForm} loading={loading}>
            {translate("save")}
          </Button>
        </div>
      </SettingGroup>

      <Divider />

      <SettingGroup
        title={translate("setting.dflow")}
        description={translate("setting.dflowDescription")}
      >
        <Form layout="vertical" form={dflowForm}>
          <Form.Item
            label={`${translate("setting.apiKeys")}:`}
            name="dflowApiKeys"
            tooltip={translate("workflow.dflowApiKeyTooltip")}
          >
            <TextArea
              name="dflowApiKeys"
              placeholder={translate("setting.apiKeysPlaceholder")}
              className="custom-input"
              rows={2}
            />
          </Form.Item>
        </Form>

        <div className="button">
          <Button type="primary" onClick={onSubmitDflowForm} loading={loading}>
            {translate("save")}
          </Button>
        </div>
      </SettingGroup>

      <Divider />

      <ScreenCaptureWrapper>
        <SwitchRow
          name="isScreenCaptureProtectionOn"
          title={translate("setting.screenCaptureProtection")}
          description={translate("setting.screenCaptureProtectionDescription")}
          isChecked={Boolean(preference?.isScreenCaptureProtectionOn)}
          onChange={onToggleScreenCapture}
        />
      </ScreenCaptureWrapper>
    </Fragment>
  );
};

export default connect(
  (state: RootState) => ({
    preference: state?.Preference?.preference,
  }),
  {},
)(Other);
