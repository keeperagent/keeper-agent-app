import { Fragment } from "react";
import { FormInstance } from "antd";
import { useTranslation } from "@/hook";
import VariableField from "./VariableField";

type IProps = {
  form: FormInstance;
};

const GasFields = (props: IProps) => {
  const { form } = props;
  const { translate } = useTranslation();

  return (
    <Fragment>
      <VariableField
        form={form}
        name="gasLimit"
        label={translate("workflow.gasLimit")}
        placeholder={translate("workflow.gasLimitPlaceholder")}
      />
      <VariableField
        form={form}
        name="gasPrice"
        label={translate("workflow.gasPrice")}
        placeholder={translate("workflow.gasPricePlaceholder")}
      />
    </Fragment>
  );
};

export default GasFields;
