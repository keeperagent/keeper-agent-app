import { FormInstance } from "antd";
import { useTranslation } from "@/hook";
import VariableField from "../OnchainForm/VariableField";
import { WalletWrapper } from "../OnchainForm/style";

type IProps = {
  form: FormInstance;
};

const TokenInfo = (props: IProps) => {
  const { form } = props;
  const { translate } = useTranslation();

  return (
    <WalletWrapper>
      <VariableField
        form={form}
        name="tokenName"
        label={translate("tokenName")}
        placeholder={translate("workflow.tokenNamePlaceholder")}
        isRequired
      />
      <VariableField
        form={form}
        name="symbol"
        label={translate("workflow.tokenSymbol")}
        placeholder={translate("workflow.tokenSymbolPlaceholder")}
        isRequired
      />
      <VariableField
        form={form}
        name="imageUrl"
        label={translate("workflow.logoUrl")}
        placeholder={translate("workflow.logoUrlPlaceholder")}
        isRequired
        isFullWidth
      />
      <VariableField
        form={form}
        name="description"
        label={translate("workflow.tokenDescription")}
        placeholder={translate("workflow.tokenDescriptionPlaceholder")}
        isFullWidth
      />
      <VariableField
        form={form}
        name="buyAmountSol"
        label={translate("workflow.buyAmountInSol")}
        placeholder={translate("workflow.buyAmountInSolPlaceholder")}
        tooltip={translate("workflow.buyAmountInSolTooltip")}
        isFullWidth
      />
    </WalletWrapper>
  );
};

export default TokenInfo;
