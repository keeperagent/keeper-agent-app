import { Form, FormInstance, InputNumber } from "antd";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import SwitchRow from "@/component/SwitchRow";
import { FieldRow } from "@/component/ModalCampaign/style";

export const DEFAULT_SLIPPAGE = 1;
const DEFAULT_MAX_PRICE_IMPACT = 2;

export const getMaxPriceImpact = (savedValue?: number) => {
  if (savedValue === undefined) {
    return DEFAULT_MAX_PRICE_IMPACT;
  }
  return savedValue;
};

type IProps = {
  form: FormInstance;
  isOpen: boolean;
  setOpen: (payload: boolean) => void;
  slippageField: string;
  priceImpactField: string;
  dynamicSlippageBy?: string;
};

const SlippageRow = (props: IProps) => {
  const {
    form,
    isOpen,
    setOpen,
    slippageField,
    priceImpactField,
    dynamicSlippageBy,
  } = props;
  const { translate } = useTranslation();
  const isDynamicSlippage = Boolean(Form.useWatch("dynamicSlippage", form));
  const slippage = Form.useWatch(slippageField, form) || 0;
  const priceImpact = Form.useWatch(priceImpactField, form) || 0;

  const requiredRule = {
    required: true,
    message: translate("form.requiredField"),
  };

  const onChangeDynamicSlippage = (isChecked: boolean) => {
    form.setFieldValue(slippageField, isChecked ? 0 : DEFAULT_SLIPPAGE);
  };

  const getSummary = () => {
    const slippageText = isDynamicSlippage
      ? translate("workflow.dynamicSlippage")
      : `${slippage}%`;
    return `${slippageText} · ${translate("workflow.priceImpact")} ${priceImpact}%`;
  };

  return (
    <SectionCard
      title={translate("workflow.slippage")}
      summary={getSummary()}
      isOpen={isOpen}
      setOpen={setOpen}
    >
      <FieldRow $totalColumn={2}>
        <Form.Item
          label={translate("workflow.maxSlippage")}
          name={slippageField}
          required={false}
          rules={[requiredRule]}
        >
          <InputNumber
            placeholder={translate("workflow.slippagePlaceholder")}
            className="custom-input-number"
            size="large"
            style={{ width: "100%" }}
            min={0}
            disabled={isDynamicSlippage}
          />
        </Form.Item>

        <Form.Item
          label={translate("workflow.maxPriceImpact")}
          name={priceImpactField}
          required={false}
          rules={[requiredRule]}
        >
          <InputNumber
            placeholder={translate("workflow.priceImpactPlaceholder")}
            className="custom-input-number"
            size="large"
            style={{ width: "100%" }}
            min={0}
          />
        </Form.Item>
      </FieldRow>

      {dynamicSlippageBy && (
        <SwitchRow
          name="dynamicSlippage"
          title={translate("workflow.dynamicSlippage")}
          description={`${translate("workflow.estimatedBy")} ${dynamicSlippageBy}`}
          onChange={onChangeDynamicSlippage}
        />
      )}
    </SectionCard>
  );
};

export default SlippageRow;
