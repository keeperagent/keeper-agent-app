import { useEffect, useMemo, useState } from "react";
import { Form } from "antd";
import _ from "lodash";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { ITransferTokenNodeConfig } from "@/electron/type";
import { CHAIN_TYPE, NODE_STATUS, WALLET_VARIABLE } from "@/electron/constant";
import {
  NODE_ACTION,
  DEFAULT_EXTENSION_TIMEOUT,
} from "@/electron/simulator/constant";
import { useGetListNodeEndpointGroup } from "@/hook";
import { TAB } from "@/component/Workflow/ModalNodeConfig/common/util";

export type IBaseConfig = Pick<
  ITransferTokenNodeConfig,
  | "name"
  | "sleep"
  | "timeout"
  | "status"
  | "onSuccess"
  | "onError"
  | "retry"
  | "maxConcurrency"
  | "skipSetting"
  | "alertTelegramWhenError"
  | "variable"
  | "privateKey"
  | "nodeEndpointGroupId"
>;

export type IProcessorProps<IConfig> = {
  onCloseModal: () => any;
  onSaveNodeConfig: (config: IConfig) => void;
  config: IConfig;
  isModalOpen: boolean;
};

type IOption = {
  config: IBaseConfig;
  isModalOpen: boolean;
  onCloseModal: () => any;
  chainType: CHAIN_TYPE;
  defaultVariable?: string;
  // the fields that only this processor has, for example { amount: "0.5" }
  fieldValue: Record<string, any>;
  // the closed rows and their fields, for example { advanced: ["variable"] }
  rowField: Record<string, string[]>;
  // values: the new values of the fields in fieldValue
  onSave: (baseConfig: IBaseConfig, values: any) => void;
};

const LIST_BASE_FIELD = [
  "name",
  "sleep",
  "timeout",
  "privateKey",
  "nodeEndpointGroupId",
  "variable",
  "onSuccess",
  "onError",
  "leftSide",
  "condition",
  "rightSide",
  "alertTelegramWhenError",
  "retry",
  "maxConcurrency",
];
const ROW_OPEN_MS = 300;
let searchNodeEndpointGroupTimeOut: any = null;

export const useOnchainForm = (option: IOption) => {
  const { config, isModalOpen, onCloseModal, chainType } = option;
  const { defaultVariable, fieldValue, rowField, onSave } = option;

  const [activeTab, setActiveTab] = useState(TAB.DETAIL);
  const [isSkip, setIsSkip] = useState(false);
  const [listOpenRow, setListOpenRow] = useState<string[]>([]);
  const [form] = Form.useForm();

  const listNodeEndpointGroup = useSelector(
    (state: RootState) => state?.NodeEndpointGroup?.listNodeEndpointGroup,
  );
  const { getListNodeEndpointGroup, loading: isSelectLoading } =
    useGetListNodeEndpointGroup();

  useEffect(() => {
    getListNodeEndpointGroup({ page: 1, pageSize: 1000 });
  }, []);

  useEffect(() => {
    form.setFieldsValue({
      name: config?.name,
      sleep: config?.sleep,
      timeout: config?.timeout || DEFAULT_EXTENSION_TIMEOUT / 1000,

      nodeEndpointGroupId: config?.nodeEndpointGroupId,
      onSuccess: config?.onSuccess || NODE_ACTION.CONTINUE_RUN,
      onError: config?.onError || NODE_ACTION.PAUSE_THREAD,
      leftSide: config?.skipSetting?.leftSide,
      condition: config?.skipSetting?.condition,
      rightSide: config?.skipSetting?.rightSide,
      alertTelegramWhenError: config?.alertTelegramWhenError,

      variable: config?.variable || defaultVariable,
      privateKey:
        config?.privateKey || `{{${WALLET_VARIABLE.WALLET_PRIVATE_KEY}}}`,
      retry: config?.retry || 0,
      maxConcurrency: config?.maxConcurrency || 0,
      ...fieldValue,
    });
    setIsSkip(Boolean(config?.skipSetting?.isSkip));
    setActiveTab(TAB.DETAIL);
    setListOpenRow([]);
  }, [isModalOpen, config, form]);

  const listValidNodeEndpointGroup = useMemo(() => {
    return listNodeEndpointGroup?.filter(
      (group) => group?.chainType === chainType,
    );
  }, [listNodeEndpointGroup, chainType]);

  useEffect(() => {
    if (!isModalOpen || chainType === CHAIN_TYPE.EVM) {
      return;
    }
    if (form.getFieldValue("nodeEndpointGroupId")) {
      return;
    }
    const defaultGroup = listValidNodeEndpointGroup?.find((group) =>
      Boolean(group?.totalNodeEndpoint),
    );
    if (defaultGroup) {
      form.setFieldValue("nodeEndpointGroupId", defaultGroup?.id);
    }
  }, [isModalOpen, config, chainType, listValidNodeEndpointGroup, form]);

  const onSearchNodeEndpointGroup = (text: string) => {
    if (searchNodeEndpointGroupTimeOut) {
      clearTimeout(searchNodeEndpointGroupTimeOut);
    }
    searchNodeEndpointGroupTimeOut = setTimeout(() => {
      getListNodeEndpointGroup({ page: 1, pageSize: 1000, searchText: text });
    }, 200);
  };

  const onSubmit = async () => {
    try {
      const listField = Object.keys(fieldValue);
      const values = await form.validateFields([
        ...LIST_BASE_FIELD,
        ...listField,
      ]);

      const baseConfig = {
        name: values.name,
        sleep: values.sleep,
        timeout: values.timeout,
        privateKey: values.privateKey,
        nodeEndpointGroupId: values.nodeEndpointGroupId,
        variable: values.variable,
        status: NODE_STATUS.RUN,
        onError: values.onError,
        onSuccess: values.onSuccess,
        skipSetting: {
          leftSide: values.leftSide,
          rightSide: values.rightSide,
          condition: values.condition,
          isSkip,
        },
        alertTelegramWhenError: values.alertTelegramWhenError,
        retry: values.retry,
        maxConcurrency: values.maxConcurrency,
      };
      onSave(baseConfig, _.pick(values, listField));

      onCloseModal();
    } catch {}
  };

  const onSubmitFailed = (error: { errorFields: { name: any[] }[] }) => {
    const listErrorField = error.errorFields.map((field) => field.name[0]);
    const listErrorRow = Object.keys(rowField).filter((row) =>
      rowField[row].some((field) => listErrorField.includes(field)),
    );
    setListOpenRow([...listOpenRow, ...listErrorRow]);
    setTimeout(() => {
      form.scrollToField(error.errorFields[0].name, { block: "center" });
    }, ROW_OPEN_MS);
  };

  const getRowProps = (row: string) => ({
    form,
    isOpen: listOpenRow.includes(row),
    setOpen: (isOpen: boolean) => {
      const listOtherRow = listOpenRow.filter((openRow) => openRow !== row);
      setListOpenRow(isOpen ? [...listOtherRow, row] : listOtherRow);
    },
  });

  const endpointProps = {
    chainType,
    listNodeEndpointGroup: listValidNodeEndpointGroup,
    isLoading: isSelectLoading,
    onSearch: onSearchNodeEndpointGroup,
  };

  return {
    form,
    getRowProps,
    layoutProps: {
      form,
      activeTab,
      setActiveTab,
      isSkip,
      setIsSkip,
      onSubmit,
      onSubmitFailed,
      onCloseModal,
    },
    walletProps: { form, ...endpointProps },
    endpointProps,
  };
};
