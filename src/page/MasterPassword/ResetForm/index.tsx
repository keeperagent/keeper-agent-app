import { Form, Row, Col, Alert } from "antd";
import { useTranslation } from "@/hook";
import { PasswordInput } from "@/component/Input";
import { PrimaryButton } from "@/component/Button";

type ResetFormProps = {
  onSubmit: (values: {
    newPassword?: string;
    confirmNewPassword?: string;
  }) => void;
  loading: boolean;
  isSuccess: boolean;
  shakeKey: number;
  errorMessage: string | null;
  onInvalid: () => void;
  onBack: () => void;
};

const ResetForm = ({
  onSubmit,
  loading,
  isSuccess,
  shakeKey,
  errorMessage,
  onInvalid,
  onBack,
}: ResetFormProps) => {
  const [form] = Form.useForm();
  const { translate } = useTranslation();

  const submitForm = () => {
    const values = form.getFieldsValue();
    const newPwd = values?.newPassword;
    const confirmPwd = values?.confirmNewPassword;

    if (!newPwd) {
      onInvalid();
      form.setFields([
        {
          name: "newPassword",
          errors: [translate("masterPassword.required")],
        },
      ]);
      return;
    }

    if (!confirmPwd) {
      onInvalid();
      form.setFields([
        {
          name: "confirmNewPassword",
          errors: [translate("masterPassword.confirmRequired")],
        },
      ]);
      return;
    }

    if (newPwd !== confirmPwd) {
      onInvalid();
      form.setFields([
        {
          name: "confirmNewPassword",
          errors: [translate("masterPassword.mismatch")],
        },
      ]);
      return;
    }

    onSubmit(values);
  };

  const focusConfirmPassword = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    event?.preventDefault();
    event?.stopPropagation();
    const confirmInput = document.querySelector<HTMLInputElement>(
      ".password-field-confirm-new-password input",
    );
    confirmInput?.focus();
  };

  const onPressEnterConfirmPassword = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    event?.preventDefault();
    event?.stopPropagation();
    submitForm();
  };

  return (
    <Form layout="vertical" form={form} onFinish={submitForm}>
      <Row justify="center" style={{ marginTop: "var(--margin-top)" }}>
        <Col span={24}>
          <Form.Item
            label={`${translate("masterPassword.newPasswordLabel")}:`}
            className="password"
          >
            <PasswordInput
              name="newPassword"
              extendClass="new-password"
              onPressEnter={focusConfirmPassword}
            />
          </Form.Item>
        </Col>

        <Col span={24}>
          <Form.Item
            label={`${translate("masterPassword.confirmLabel")}:`}
            className="password"
          >
            <PasswordInput
              name="confirmNewPassword"
              extendClass="confirm-new-password"
              onPressEnter={onPressEnterConfirmPassword}
            />
          </Form.Item>
        </Col>
      </Row>

      <Row
        style={{
          marginBottom: "var(--margin-bottom)",
          width: "100%",
        }}
      >
        <Col span={24}>
          <Alert
            type="info"
            title={translate("masterPassword.changeInfo")}
            style={{
              borderColor: "transparent",
              width: "100%",
            }}
          />
        </Col>
      </Row>

      <Row justify="center">
        <Col span={24}>
          <PrimaryButton
            text={translate("masterPassword.changeButton")}
            successText={translate("masterPassword.changed")}
            isPending={loading}
            isSuccess={isSuccess}
            shakeKey={shakeKey}
            onClick={submitForm}
          />
        </Col>
      </Row>

      <div className="footer">
        <div className="footer-link" onClick={onBack}>
          {translate("masterPassword.backToUnlock")}
        </div>
      </div>

      {!loading && errorMessage && (
        <Row style={{ marginTop: "2rem", width: "100%" }}>
          <Col span={24}>
            <Alert
              title={errorMessage}
              type="error"
              style={{
                borderColor: "transparent",
                width: "100%",
              }}
            />
          </Col>
        </Row>
      )}
    </Form>
  );
};

export default ResetForm;
