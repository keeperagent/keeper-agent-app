import { Form } from "antd";
import _ from "lodash";
import { IEVMReadFromContractNodeConfig } from "@/electron/type";
import { CHAIN_TYPE } from "@/electron/constant";
import FormLayout from "../OnchainForm/FormLayout";
import EndpointField from "../OnchainForm/EndpointField";
import ContractFields from "../OnchainForm/ContractFields";
import {
  ABI_ITEM,
  cleanListInput,
  cleanListVariable,
} from "../OnchainForm/contractAbi";
import { IProcessorProps, useOnchainForm } from "../OnchainForm/useOnchainForm";

const ReadContractEVM = (
  props: IProcessorProps<IEVMReadFromContractNodeConfig>,
) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;

  const { form, layoutProps, endpointProps } = useOnchainForm({
    config,
    isModalOpen,
    onCloseModal,
    chainType: CHAIN_TYPE.EVM,
    fieldValue: {
      contractAddress: config?.contractAddress,
      contractAbi: config?.contractAbi,
      method: config?.method,
      listInput: config?.listInput || [],
      listVariable: config?.listVariable || [],
    },
    rowField: {},
    onSave: (baseConfig, values) => {
      onSaveNodeConfig({
        ..._.omit(baseConfig, ["privateKey", "variable"]),
        ...values,
        listInput: cleanListInput(values.listInput),
        listVariable: cleanListVariable(values.listVariable),
      });
    },
  });

  const method = Form.useWatch("method", { form, preserve: true });

  return (
    <FormLayout
      {...layoutProps}
      summary={method || ""}
      focusField="contractAddress"
    >
      <ContractFields
        form={form}
        itemType={ABI_ITEM.READ}
        endpointField={<EndpointField {...endpointProps} />}
      />
    </FormLayout>
  );
};

export default ReadContractEVM;
