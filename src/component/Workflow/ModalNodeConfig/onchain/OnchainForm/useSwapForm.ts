import { Form } from "antd";
import _ from "lodash";
import { ISwapCetusNodeConfig } from "@/electron/type";
import { CHAIN_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import { useOnchainForm } from "./useOnchainForm";

type ISwapBaseConfig = Omit<ISwapCetusNodeConfig, "swapInput">;

type IOption = {
  config: ISwapBaseConfig & {
    swapInput?: {
      inputTokenAddress: string;
      outputTokenAddress: string;
      amount: string;
      shouldWaitTransactionComfirmed: boolean;
    };
  };
  isModalOpen: boolean;
  onCloseModal: () => any;
  chainType: CHAIN_TYPE;
  defaultVariable: string;
  slippageField: string;
  priceImpactField: string;
  swapValue: Record<string, any>;
  onSave: (baseConfig: ISwapBaseConfig, swapInput: any) => void;
};

const ROW = { SLIPPAGE: "slippage", ADVANCED: "advanced" };

export const useSwapForm = (option: IOption) => {
  const { config, isModalOpen, onCloseModal, chainType } = option;
  const { defaultVariable, slippageField, priceImpactField } = option;
  const { swapValue, onSave } = option;
  const { translate } = useTranslation();
  const swapInput = config?.swapInput;

  const { form, layoutProps, walletProps, getRowProps } = useOnchainForm({
    config,
    isModalOpen,
    onCloseModal,
    chainType,
    defaultVariable,
    fieldValue: {
      numberOfTrasaction: config?.numberOfTrasaction || "1",
      inputTokenAddress: swapInput?.inputTokenAddress,
      outputTokenAddress: swapInput?.outputTokenAddress,
      amount: swapInput?.amount,
      shouldWaitTransactionComfirmed:
        typeof swapInput?.shouldWaitTransactionComfirmed === "undefined"
          ? true
          : Boolean(swapInput?.shouldWaitTransactionComfirmed),
      ...swapValue,
    },
    rowField: {
      [ROW.SLIPPAGE]: [slippageField, priceImpactField],
      [ROW.ADVANCED]: ["variable", "numberOfTrasaction", "dealineInSecond"],
    },
    onSave: (baseConfig, values) => {
      const { numberOfTrasaction } = values;
      onSave(
        { ...baseConfig, numberOfTrasaction },
        _.omit(values, "numberOfTrasaction"),
      );
    },
  });

  const amount = Form.useWatch("amount", { form, preserve: true });
  const slippage = Form.useWatch(slippageField, { form, preserve: true });
  const isDynamicSlippage = Form.useWatch("dynamicSlippage", {
    form,
    preserve: true,
  });

  const getSummary = () => {
    if (!amount) {
      return "";
    }
    const slippageText = isDynamicSlippage
      ? translate("workflow.dynamicSlippage")
      : `${translate("workflow.slippage")} ${slippage || 0}%`;
    return `${amount} · ${slippageText}`;
  };

  return {
    form,
    layoutProps: { ...layoutProps, summary: getSummary() },
    walletProps,
    slippageProps: {
      ...getRowProps(ROW.SLIPPAGE),
      slippageField,
      priceImpactField,
    },
    advancedProps: getRowProps(ROW.ADVANCED),
  };
};
