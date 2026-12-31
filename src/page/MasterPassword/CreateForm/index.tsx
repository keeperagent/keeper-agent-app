import { Form, Row, Col, Alert } from "antd";
import { useTranslation } from "@/hook";
import { PasswordInput } from "@/component/Input";
import { PrimaryButton } from "@/component/Button";

type CreateFormProps = {
  form: ReturnType<typeof Form.useForm>[0];
  onSubmit: () => void;
  loading: boolean;
  isSuccess: boolean;
  shakeKey: number;
  errorMessage: string | null;
  onSignOutClick: () => void;
  onPasswordChange?: () => void;
};

const CreateForm = ({
  form,
  onSubmit,
  loading,
  isSuccess,
  shakeKey,
  errorMessage,
  onSignOutClick,
  onPasswordChange,
}: CreateFormProps) => {
  const { translate } = useTranslation();

  const focusConfirmPassword = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    event?.preventDefault();
    event?.stopPropagation();
    const confirmInput = document.querySelector<HTMLInputElement>(
      ".password-field-confirm-password input",
    );
    confirmInput?.focus();
  };

  const onPressEnterConfirmPassword = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    event?.preventDefault();
    event?.stopPropagation();
    onSubmit();
  };

  return (
    <Form layout="vertical" form={form} onFinish={onSubmit}>
      <Row justify="center" style={{ marginTop: "var(--margin-top)" }}>
        <Col span={24}>
          <Form.Item
            label={`${translate("masterPassword.label")}:`}
            className="password"
          >
            <PasswordInput
              name="masterPassword"
              onChange={onPasswordChange}
              extendClass="master-password"
              onPressEnter={focusConfirmPassword}
            />
          </Form.Item>
        </Col>
      </Row>

      <Row justify="center">
        <Col span={24}>
          <Form.Item
            label={`${translate("masterPassword.confirmLabel")}:`}
            className="password"
          >
            <PasswordInput
              name="confirmPassword"
              onChange={onPasswordChange}
              extendClass="confirm-password"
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
            title={translate("masterPassword.setupInfo")}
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
            text={translate("masterPassword.createButton")}
            successText={translate("masterPassword.created")}
            isPending={loading}
            isSuccess={isSuccess}
            shakeKey={shakeKey}
            onClick={onSubmit}
          />
        </Col>
      </Row>

      <div className="footer">
        <div className="footer-link" onClick={onSignOutClick}>
          {translate("masterPassword.backToLogin")}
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

export default CreateForm;
