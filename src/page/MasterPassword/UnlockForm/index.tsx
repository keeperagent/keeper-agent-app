import { Form, FormInstance } from "antd";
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
  isSuccess: boolean;
  shakeKey: number;
  errorMessage: string | null;
  onResetClick: () => void;
  onSignOutClick: () => void;
  onPasswordChange?: () => void;
};

const UnlockForm = ({
  form,
  onSubmit,
  loading,
  isSuccess,
  shakeKey,
  errorMessage,
  onResetClick,
  onSignOutClick,
  onPasswordChange,
}: UnlockFormProps) => {
  const { translate } = useTranslation();
  const hasError = Boolean(errorMessage) && !loading;

  return (
    <UnlockFormWrapper className={hasError ? "has-error" : ""}>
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

        <HintText className={hasError ? "error" : ""} role="status">
          {hasError ? errorMessage : translate("masterPassword.unlockInfo")}
        </HintText>

        <UnlockButtonWrapper>
          <PrimaryButton
            text={translate("masterPassword.unlockButton")}
            successText={translate("masterPassword.unlocked")}
            isPending={loading}
            isSuccess={isSuccess}
            shakeKey={shakeKey}
            onClick={onSubmit}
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
