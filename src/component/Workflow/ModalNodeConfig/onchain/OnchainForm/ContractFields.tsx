import { Fragment, ReactNode, useMemo } from "react";
import { Form, FormInstance, Input, Select } from "antd";
import { useTranslation } from "@/hook";
import { convertCamelCaseToVariable } from "@/component/Workflow/util";
import VariableField from "./VariableField";
import InputParameterList from "./InputParameterList";
import ResultVariableList from "./ResultVariableList";
import {
  ABI_ITEM,
  IAbiParameter,
  findItem,
  getListItemName,
  getListResult,
  isPayable,
  parseAbi,
} from "./contractAbi";
import { GroupTitle, WalletWrapper } from "./style";

type IProps = {
  form: FormInstance;
  itemType: ABI_ITEM;
  endpointField?: ReactNode;
};

const ContractFields = (props: IProps) => {
  const { form, itemType, endpointField } = props;
  const { translate } = useTranslation();
  const isEvent = itemType === ABI_ITEM.EVENT;
  const itemField = isEvent ? "eventName" : "method";

  const abiText = Form.useWatch("contractAbi", form);
  const itemName = Form.useWatch(itemField, form);
  const nativeTokenAmount = Form.useWatch("nativeTokenAmount", {
    form,
    preserve: true,
  });
  const abi = useMemo(() => parseAbi(abiText), [abiText]);
  const item = findItem(abi, itemType, itemName);

  const listOption = getListItemName(abi, itemType).map((name) => ({
    value: name,
    label: name,
  }));
  const listInput = isEvent ? [] : item?.inputs || [];
  const listResult = getListResult(item, itemType);

  const isNativeAmountShown =
    itemType === ABI_ITEM.WRITE &&
    (isPayable(item) || Number(nativeTokenAmount || 0) !== 0);

  const getDefaultVariable = (
    result: IAbiParameter,
    index: number,
    name: string,
    total: number,
  ) => {
    if (result?.name) {
      return convertCamelCaseToVariable(result.name.trim());
    }
    const variable = convertCamelCaseToVariable(name);
    return total > 1 ? `${variable}_${index + 1}` : variable;
  };

  const resetItemValue = (name?: string) => {
    const newListResult = getListResult(
      findItem(abi, itemType, name),
      itemType,
    );
    form.setFieldsValue({
      listInput: [],
      listVariable: newListResult.map((result, index) =>
        getDefaultVariable(result, index, name || "", newListResult.length),
      ),
      nativeTokenAmount: "0",
    });
  };

  const onChangeAbi = (text: string) => {
    const newAbi = parseAbi(text);
    if (!newAbi || !itemName || findItem(newAbi, itemType, itemName)) {
      return;
    }
    form.setFieldValue(itemField, undefined);
    resetItemValue();
  };

  const requiredRule = {
    required: true,
    message: translate("form.requiredField"),
  };
  const abiRule = {
    validator: async (_rule: any, text: string) => {
      if (text && !parseAbi(text)) {
        throw new Error(translate("workflow.invalidContractAbi"));
      }
    },
  };

  return (
    <Fragment>
      <WalletWrapper>
        {isEvent ? (
          <Form.Item
            label={translate("workflow.contractAddress")}
            name="contractAddress"
            className="full-width"
            tooltip={translate("workflow.contractAddressToMonitorTooltip")}
          >
            <Input
              placeholder={translate("workflow.contractAddressToMonitor")}
              className="custom-input"
              size="large"
            />
          </Form.Item>
        ) : (
          <VariableField
            form={form}
            name="contractAddress"
            label={translate("workflow.contractAddress")}
            placeholder={translate("workflow.enterContractAddress")}
            isRequired
            isFullWidth
          />
        )}

        <Form.Item
          label={translate("workflow.contractAbi")}
          name="contractAbi"
          className="full-width"
          required={false}
          rules={[requiredRule, abiRule]}
        >
          <Input.TextArea
            placeholder={translate("workflow.enterContractAbi")}
            className="custom-input"
            size="large"
            rows={2}
            onChange={(event) => onChangeAbi(event.target.value)}
          />
        </Form.Item>

        <Form.Item
          label={translate(
            isEvent
              ? "workflow.contractEventName"
              : "workflow.contractMethodName",
          )}
          name={itemField}
          className={endpointField ? "" : "full-width"}
          required={false}
          rules={[requiredRule]}
        >
          <Select
            showSearch
            disabled={!abiText}
            placeholder={translate(
              isEvent ? "workflow.selectEvent" : "workflow.selectMethod",
            )}
            size="large"
            className="custom-select"
            options={listOption}
            onChange={resetItemValue}
          />
        </Form.Item>

        {endpointField}

        {isNativeAmountShown && (
          <VariableField
            form={form}
            name="nativeTokenAmount"
            label={translate("workflow.nativeTokenAmount")}
            placeholder={translate("workflow.nativeTokenInputPlaceholder")}
            isFullWidth
          />
        )}
      </WalletWrapper>

      {listInput.length > 0 && (
        <Fragment>
          <GroupTitle>{translate("workflow.listInputParameter")}</GroupTitle>
          <InputParameterList
            form={form}
            itemName={itemName}
            listInput={listInput}
          />
        </Fragment>
      )}

      {listResult.length > 0 && (
        <Fragment>
          <GroupTitle>
            {translate("workflow.listVariableToSaveResult")}
          </GroupTitle>
          <ResultVariableList itemName={itemName} listResult={listResult} />
        </Fragment>
      )}
    </Fragment>
  );
};

export default ContractFields;
