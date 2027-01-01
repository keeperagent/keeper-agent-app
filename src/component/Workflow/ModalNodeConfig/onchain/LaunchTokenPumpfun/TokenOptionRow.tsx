import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import SwitchRow from "@/component/SwitchRow";
import VariableField from "../OnchainForm/VariableField";

type IProps = {
  form: FormInstance;
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
};

const TokenOptionRow = (props: IProps) => {
  const { form, isOpen, setOpen } = props;
  const { translate } = useTranslation();
  const isCashback = Form.useWatch("enableCashback", form);
  const vanityKey = Form.useWatch("vanityAddressPrivateKey", form);

  // Example: "Cashback · Custom address". Never the key itself
  const getSummary = () => {
    const listOption: string[] = [];
    if (isCashback) {
      listOption.push(translate("workflow.cashback"));
    }
    if (vanityKey) {
      listOption.push(translate("workflow.customAddress"));
    }
    return listOption.join(" · ") || translate("workflow.none");
  };

  return (
    <SectionCard
      title={translate("workflow.tokenOption")}
      summary={getSummary()}
      isOpen={isOpen}
      setOpen={setOpen}
    >
      <VariableField
        form={form}
        name="vanityAddressPrivateKey"
        label={translate("workflow.vanityAddressPrivateKey")}
        placeholder={translate("workflow.vanityAddressPrivateKeyPlaceholder")}
        tooltip={translate("workflow.pumpVanityAddressHelper")}
      />
      <SwitchRow
        name="enableCashback"
        title={translate("workflow.cashback")}
        description={translate("workflow.cashbackDescription")}
      />
    </SectionCard>
  );
};

export default TokenOptionRow;
