import { Form } from "antd";
import _ from "lodash";
import { IEVMSnipeContractNodeConfig } from "@/electron/type";
import { CHAIN_TYPE, CONTRACT_SNIPER_MODE } from "@/electron/constant";
import FormLayout from "../OnchainForm/FormLayout";
import EndpointField from "../OnchainForm/EndpointField";
import ContractFields from "../OnchainForm/ContractFields";
import { ABI_ITEM, cleanListVariable } from "../OnchainForm/contractAbi";
import { IProcessorProps, useOnchainForm } from "../OnchainForm/useOnchainForm";
import { RowPanel } from "../OnchainForm/style";
import BlockRow from "./BlockRow";
import EventRow from "./EventRow";

const ROW = {
  BLOCK: "block",
  EVENT: "event",
};

const SnipeContractEVM = (
  props: IProcessorProps<IEVMSnipeContractNodeConfig>,
) => {
  const { config, isModalOpen, onCloseModal, onSaveNodeConfig } = props;
  const input = config?.input;

  const { form, layoutProps, endpointProps, getRowProps } = useOnchainForm({
    config,
    isModalOpen,
    onCloseModal,
    chainType: CHAIN_TYPE.EVM,
    fieldValue: {
      contractAddress: input?.contractAddress,
      contractAbi: config?.contractAbi,
      eventName: config?.eventName,
      listVariable: input?.listVariable || [],
      isStartFromCurrentBlock: input
        ? Boolean(config?.isStartFromCurrentBlock)
        : true,
      fromBlock: input?.fromBlock,
      toBlock: input?.toBlock,
      blockStep: input?.blockStep || 1,
      confirmationBlock: input?.confirmationBlock || 0,
      maxEventAge: input?.maxEventAge,
      profileMode:
        input?.profileMode || CONTRACT_SNIPER_MODE.ONE_EVENT_ALL_PROFILE,
    },
    rowField: {
      [ROW.BLOCK]: ["fromBlock", "toBlock", "blockStep", "confirmationBlock"],
      [ROW.EVENT]: ["profileMode"],
    },
    onSave: (baseConfig, values) => {
      const { isStartFromCurrentBlock, contractAbi, eventName } = values;
      const newInput = {
        ..._.pick(values, [
          "contractAddress",
          "fromBlock",
          "toBlock",
          "blockStep",
          "confirmationBlock",
          "maxEventAge",
          "profileMode",
        ]),
        listVariable: cleanListVariable(values.listVariable),
        eventAbi: "",
        listNodeEndpoint: [],
      };
      if (isStartFromCurrentBlock) {
        newInput.fromBlock = undefined;
        newInput.toBlock = undefined;
      } else {
        newInput.maxEventAge = undefined;
      }

      onSaveNodeConfig({
        ..._.omit(baseConfig, ["privateKey", "variable"]),
        isStartFromCurrentBlock,
        contractAbi,
        eventName,
        input: newInput,
      });
    },
  });

  const eventName = Form.useWatch("eventName", { form, preserve: true });

  return (
    <FormLayout
      {...layoutProps}
      summary={eventName || ""}
      focusField="contractAddress"
      isTimeoutHidden
    >
      <ContractFields
        form={form}
        itemType={ABI_ITEM.EVENT}
        endpointField={<EndpointField {...endpointProps} />}
      />
      <RowPanel>
        <BlockRow {...getRowProps(ROW.BLOCK)} />
        <EventRow {...getRowProps(ROW.EVENT)} />
      </RowPanel>
    </FormLayout>
  );
};

export default SnipeContractEVM;
