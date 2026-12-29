import { Form } from "antd";
import { connect } from "react-redux";
import { useTranslation } from "@/hook";
import { RootState } from "@/redux/store";
import { PasswordInput } from "@/component/Input";
import SwitchCard from "@/component/SwitchCard";
import { Wrapper } from "./style";

type IProps = {
  title: string;
  description: string;
  extendClass: string;
  hasSavedKey?: boolean; // a key is saved but never shown, leave the input empty to keep it
  isLightMode: boolean;
};

// put it inside a <Form>. It fills the fields "isEncrypt" and "encryptKey"
const EncryptCard = (props: IProps) => {
  const { title, description, extendClass, hasSavedKey, isLightMode } = props;
  const { translate } = useTranslation();
  const form = Form.useFormInstance();
  const isEncrypt = Form.useWatch("isEncrypt", form);

  const onChangeEncrypt = (isChecked: boolean) => {
    // the form keeps the value of a hidden field, so an old key would still be used
    if (!isChecked) {
      form.setFieldValue("encryptKey", "");
    }
  };

  return (
    <Wrapper $isLightMode={isLightMode}>
      <SwitchCard
        name="isEncrypt"
        title={title}
        description={description}
        onChange={onChangeEncrypt}
      >
        {isEncrypt && (
          <Form.Item
            name="encryptKey"
            rules={[
              {
                required: !hasSavedKey,
                message: translate("form.requiredField"),
              },
            ]}
          >
            <PasswordInput
              name="encryptKey"
              placeholder={translate("wallet.enterEncryptKey")}
              extendClass={extendClass}
              initialValue={hasSavedKey ? "•" : ""}
              shouldHideValue={hasSavedKey}
            />
          </Form.Item>
        )}
      </SwitchCard>
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    isLightMode: state?.Layout?.isLightMode,
  }),
  {},
)(EncryptCard);
