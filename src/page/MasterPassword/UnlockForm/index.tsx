import { Form, Alert, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import { PasswordInput } from "@/component/Input";
import { PrimaryButton } from "@/component/Button";
import {
  UnlockFormWrapper,
  HintText,
  UnlockButtonWrapper,
  ResetLink,
  LinkRow,
} from "./style";

type UnlockFormProps = {
  form: FormInstance;
  onSubmit: () => void;
  loading: boolean;
  errorMessage: string | null;
  onResetClick: () => void;
  onSignOutClick: () => void;
  onPasswordChange?: () => void;
};

const UnlockForm = ({
  form,
  onSubmit,
  loading,
  errorMessage,
  onResetClick,
  onSignOutClick,
  onPasswordChange,
}: UnlockFormProps) => {
  const { translate } = useTranslation();

  return (
    <UnlockFormWrapper>
      <Form form={form} layout="vertical" onFinish={onSubmit}>
        <PasswordInput
          name="masterPassword"
          onChange={onPasswordChange}
          placeholder={translate("masterPassword.enterPassword")}
          extendClass="unlock-master-password"
          onPressEnter={(event) => {
            event?.preventDefault();
            event?.stopPropagation();
            form.submit();
          }}
        />

        {!loading && errorMessage && (
          <Alert type="error" title={errorMessage} />
        )}

        <HintText>{translate("masterPassword.unlockInfo")}</HintText>

        <UnlockButtonWrapper>
          <PrimaryButton
            text={translate("masterPassword.unlockButton")}
            onClick={onSubmit}
            loading={loading}
          />
        </UnlockButtonWrapper>

        <LinkRow>
          <ResetLink onClick={onSignOutClick}>
            {translate("masterPassword.backToLogin")}
          </ResetLink>

          <ResetLink onClick={onResetClick}>
            {translate("masterPassword.resetPasswordLink")}
          </ResetLink>
        </LinkRow>
      </Form>
    </UnlockFormWrapper>
  );
};

export default UnlockForm;
