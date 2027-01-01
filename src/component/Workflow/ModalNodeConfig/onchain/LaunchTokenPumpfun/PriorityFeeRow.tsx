import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import VariableField from "../OnchainForm/VariableField";

type IProps = {
  form: FormInstance;
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
};

const MICRO_LAMPORT_PER_SOL = 1e15;

const PriorityFeeRow = (props: IProps) => {
  const { form, isOpen, setOpen } = props;
  const { translate } = useTranslation();
  const unitLimit = Form.useWatch("unitLimit", form);
  const unitPrice = Form.useWatch("unitPrice", form);

  // Example: 300000 units x 100000 micro lamports = "0.00003 SOL"
  const getSummary = () => {
    const fee = (Number(unitLimit) * Number(unitPrice)) / MICRO_LAMPORT_PER_SOL;
    if (isNaN(fee)) {
      return translate("workflow.custom");
    }
    if (fee <= 0) {
      return translate("workflow.none");
    }
    const feeText = fee.toLocaleString("en-US", {
      maximumSignificantDigits: 3,
    });
    return `${feeText} SOL`;
  };

  return (
    <SectionCard
      title={translate("workflow.priorityFee")}
      summary={getSummary()}
      isOpen={isOpen}
      setOpen={setOpen}
    >
      <VariableField
        form={form}
        name="unitPrice"
        label={translate("workflow.priorityFeeMicroLamport")}
        placeholder={translate("workflow.enterUnitPricePlaceholder")}
        tooltip={translate("workflow.priorityFeeMicroLamportTooltip")}
      />
      <VariableField
        form={form}
        name="unitLimit"
        label={translate("workflow.computeUnitLimit")}
        placeholder={translate("workflow.enterUnitLimitPlaceholder")}
        tooltip={translate("workflow.computeUnitLimitTooltip")}
      />
    </SectionCard>
  );
};

export default PriorityFeeRow;
