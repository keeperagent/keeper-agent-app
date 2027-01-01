import { Form, FormInstance, Segmented, Tooltip } from "antd";
import { QuestionCircleOutlined } from "@ant-design/icons";
import { useTranslation } from "@/hook";
import AmountField from "../OnchainForm/AmountField";
import TitleSwitch from "../OnchainForm/TitleSwitch";
import VariableInput from "../OnchainForm/VariableInput";
import { ActionWrapper, TokenPairWrapper } from "../OnchainForm/style";
import { ACTION } from "./config";

type IProps = {
  form: FormInstance;
  isRevoke: boolean;
};

const AllowanceBox = (props: IProps) => {
  const { form, isRevoke } = props;
  const { translate } = useTranslation();
  const isUnlimited = Form.useWatch("isUnlimitedAmount", {
    form,
    preserve: true,
  });

  return (
    <TokenPairWrapper>
      <div className="token-box">
        <div className="token-title">
          <ActionWrapper>
            <Form.Item name="action" noStyle>
              <Segmented
                options={[
                  {
                    value: ACTION.APPROVE,
                    label: translate("workflow.approve"),
                  },
                  { value: ACTION.REVOKE, label: translate("workflow.revoke") },
                ]}
              />
            </Form.Item>

            {!isRevoke && (
              <Tooltip title={translate("workflow.approveAmountTooltip")}>
                <QuestionCircleOutlined className="title-help" />
              </Tooltip>
            )}
          </ActionWrapper>

          {!isRevoke && (
            <TitleSwitch
              name="isUnlimitedAmount"
              label={translate("workflow.unlimited")}
              tooltip={translate("workflow.unlimitedTooltip")}
            />
          )}
        </div>

        {!isRevoke && isUnlimited && (
          <div className="amount-text">{translate("workflow.unlimited")}</div>
        )}

        {!isRevoke && !isUnlimited && (
          <AmountField
            form={form}
            ariaLabel={translate("workflow.approveAmount")}
          />
        )}

        <Form.Item
          name="tokenAddress"
          label={translate("tokenAddress")}
          required={false}
          rules={[{ required: true, message: translate("form.requiredField") }]}
        >
          <VariableInput
            form={form}
            fieldName="tokenAddress"
            placeholder={translate("wallet.egAddressERC20Token")}
          />
        </Form.Item>
      </div>
    </TokenPairWrapper>
  );
};

export default AllowanceBox;
