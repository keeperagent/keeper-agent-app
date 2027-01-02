import { Fragment } from "react";
import { Form, FormInstance, InputNumber } from "antd";
import { useTranslation } from "@/hook";
import GasFields from "./GasFields";

type IProps = {
  form: FormInstance;
};

const EvmFeeFields = (props: IProps) => {
  const { form } = props;
  const { translate } = useTranslation();

  return (
    <Fragment>
      <GasFields form={form} />

      <Form.Item
        name="dealineInSecond"
        label={translate("workflow.transactionDealine")}
        required={false}
        rules={[{ required: true, message: translate("form.requiredField") }]}
      >
        <InputNumber
          placeholder={translate("workflow.transactionDealinePlaceholder")}
          className="custom-input-number"
          size="large"
          style={{ width: "100%" }}
          min={1}
        />
      </Form.Item>
    </Fragment>
  );
};

export default EvmFeeFields;
