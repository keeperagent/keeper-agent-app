import { Fragment, useEffect, useState, useMemo } from "react";
import { Tabs, Form, Input, Row, Button, Select } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { NODE_ACTION } from "@/electron/simulator/constant";
import { ISaveWalletNodeConfig, IWalletGroup } from "@/electron/type";
import { EMPTY_STRING } from "@/config/constant";
import { ENCRYPT_MODE, NODE_STATUS } from "@/electron/constant";
import EncryptCard from "@/component/EncryptCard";
import {
  useTranslation,
  useGetListWalletGroup,
  useNodeEncryptKey,
} from "@/hook";
import { Wrapper, OptionWrapper } from "./style";
import {
  TAB_NAME_EN,
  TAB,
} from "@/component/Workflow/ModalNodeConfig/common/util";
import WorkflowVariable from "@/component/Workflow/WorkflowVariable";
import { FormLabelWrapper } from "@/component/Workflow/ModalNodeConfig/common/sharedStyle";
import CommonSetting from "@/component/Workflow/ModalNodeConfig/common/CommonSetting";
import SkipSetting from "@/component/Workflow/ModalNodeConfig/common/SkipSetting";

const { TextArea } = Input;
const { Option } = Select;
let searchWalletGroupTimeOut: any = null;

type Props = {
  onCloseModal: () => any;
  onSaveNodeConfig: (config: ISaveWalletNodeConfig) => void;
  config: ISaveWalletNodeConfig;
  isModalOpen: boolean;
  listWalletGroup: IWalletGroup[];
  nodeId: string;
  workflowId: number;
};

const SaveWallet = (props: Props) => {
  const { translate, locale } = useTranslation();
  const {
    onCloseModal,
    onSaveNodeConfig,
    config,
    isModalOpen,
    listWalletGroup,
    nodeId,
    workflowId,
  } = props;

  const [activeTab, setActiveTab] = useState(TAB.DETAIL);
  const [isSkip, setIsSkip] = useState(false);
  const [form] = Form.useForm();
  const { getListWalletGroup, loading } = useGetListWalletGroup();
  const { hasSavedKey, saveNodeKey } = useNodeEncryptKey({
    workflowId,
    nodeId,
    isModalOpen,
    config,
  });

  useEffect(() => {
    getListWalletGroup({
      page: 1,
      pageSize: 1000,
    });
  }, []);

  const TAB_NAME = useMemo(() => {
    return TAB_NAME_EN;
  }, [locale]);

  useEffect(() => {
    form.setFieldsValue({
      name: config?.name,
      sleep: config?.sleep,
      address: config?.address,
      phrase: config?.phrase,
      privateKey: config?.privateKey,
      isEncrypt: config?.mode === ENCRYPT_MODE.ENCRYPT,
      encryptKey: "", // set value show on UI is empty for security purpose
      walletGroup: config?.walletGroup,
      onSuccess: config?.onSuccess || NODE_ACTION.CONTINUE_RUN,
      onError: config?.onError || NODE_ACTION.PAUSE_THREAD,
      leftSide: config?.skipSetting?.leftSide,
      condition: config?.skipSetting?.condition,
      rightSide: config?.skipSetting?.rightSide,
      alertTelegramWhenError: config?.alertTelegramWhenError,
      maxConcurrency: config?.maxConcurrency || 0,
    });
    setActiveTab(TAB.DETAIL);
    setIsSkip(Boolean(config?.skipSetting?.isSkip));
  }, [isModalOpen, config, form]);

  const onChange = (key: string) => {
    setActiveTab(key);
  };

  const onSubmit = async () => {
    try {
      const {
        address,
        phrase,
        privateKey,
        sleep,
        name,
        walletGroup,
        onError,
        onSuccess,
        leftSide,
        condition,
        rightSide,
        alertTelegramWhenError,
        maxConcurrency,
        isEncrypt,
        encryptKey,
      } = await form?.validateFields([
        "sleep",
        "name",
        "address",
        "phrase",
        "privateKey",
        "walletGroup",
        "onSuccess",
        "onError",
        "leftSide",
        "condition",
        "rightSide",
        "alertTelegramWhenError",
        "maxConcurrency",
        "isEncrypt",
        "encryptKey",
      ]);

      if (isEncrypt && !encryptKey && !hasSavedKey) {
        setActiveTab(TAB.DETAIL);
        setTimeout(() => {
          form.validateFields(["encryptKey"]).catch(() => {});
        }, 100);
        return;
      }
      await saveNodeKey(isEncrypt, encryptKey);
      onSaveNodeConfig({
        sleep,
        name,
        status: NODE_STATUS.RUN,
        address,
        phrase,
        privateKey,
        walletGroup,
        encryptKey: "", // Never stored in config/Redux; key lives only in NodeSecret table.
        mode: isEncrypt ? ENCRYPT_MODE.ENCRYPT : ENCRYPT_MODE.NO_ENSCRYPT,
        onError,
        onSuccess,
        skipSetting: {
          leftSide,
          rightSide,
          condition,
          isSkip,
        },
        alertTelegramWhenError,
        retry: 0,
        maxConcurrency,
      });
      onCloseModal();
    } catch {}
  };

  const onSearchWalletGroup = (text: string) => {
    if (searchWalletGroupTimeOut) {
      clearTimeout(searchWalletGroupTimeOut);
    }
    searchWalletGroupTimeOut = setTimeout(() => {
      getListWalletGroup({ page: 1, pageSize: 1000, searchText: text });
    }, 200);
  };

  return (
    <Wrapper>
      <Tabs
        onChange={onChange}
        type="card"
        size="small"
        items={[
          {
            label: TAB_NAME[TAB.DETAIL],
            key: TAB.DETAIL,
          },
          {
            label: TAB_NAME[TAB.SETTING],
            key: TAB.SETTING,
          },
          {
            label: TAB_NAME[TAB.SKIP],
            key: TAB.SKIP,
          },
        ]}
        activeKey={activeTab}
      />

      <Form layout="vertical" form={form} initialValues={{ sleep: 0 }}>
        {activeTab === TAB.DETAIL && (
          <Fragment>
            <Form.Item
              label={`${translate("workflow.saveWalletInto")}:`}
              name="walletGroup"
              rules={[
                {
                  required: true,
                  message: translate("form.requiredField"),
                },
              ]}
            >
              <Select
                placeholder={translate("wallet.selectWalletGroup")}
                size="large"
                className="custom-select"
                showSearch
                onSearch={onSearchWalletGroup}
                filterOption={false}
                loading={loading}
                optionLabelProp="label"
              >
                {listWalletGroup?.map((group: IWalletGroup) => (
                  <Option key={group?.id} value={group?.id} label={group?.name}>
                    <OptionWrapper>
                      <div className="name">{group?.name || EMPTY_STRING}</div>
                      <div className="description">
                        {group?.note || EMPTY_STRING}
                      </div>
                    </OptionWrapper>
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item
              label={
                <FormLabelWrapper>
                  <span className="text">
                    {translate("workflow.walletAddress")}:
                  </span>
                  <WorkflowVariable form={form} fieldName="address" />
                </FormLabelWrapper>
              }
              name="address"
            >
              <TextArea
                placeholder={translate("workflow.enterWalletAddress")}
                className="custom-input"
                size="large"
                rows={2}
              />
            </Form.Item>

            <Form.Item
              label={
                <FormLabelWrapper>
                  <span className="text">Phrase:</span>
                  <WorkflowVariable form={form} fieldName="phrase" />
                </FormLabelWrapper>
              }
              name="phrase"
            >
              <TextArea
                placeholder={translate("workflow.phrasePlaceholder")}
                className="custom-input"
                size="large"
                rows={2}
              />
            </Form.Item>

            <Form.Item
              label={
                <FormLabelWrapper>
                  <span className="text">Private key:</span>
                  <WorkflowVariable form={form} fieldName="privateKey" />
                </FormLabelWrapper>
              }
              name="privateKey"
            >
              <TextArea
                placeholder={translate("workflow.privateKeyPlaceholder")}
                className="custom-input"
                size="large"
                rows={2}
              />
            </Form.Item>

            <EncryptCard
              title={translate("wallet.encryptWallet")}
              description={translate("wallet.encryptWalletDescription")}
              extendClass="encryptKey"
              hasSavedKey={hasSavedKey}
            />
          </Fragment>
        )}

        {activeTab === TAB.SETTING && (
          <CommonSetting hideTimeout={true} hideRetry={true} />
        )}

        {activeTab === TAB.SKIP && (
          <SkipSetting form={form} setIsSkip={setIsSkip} isSkip={isSkip} />
        )}
      </Form>

      <Row justify="end">
        <Button
          onClick={onCloseModal}
          style={{ marginRight: "var(--margin-right)" }}
        >
          {translate("cancel")}
        </Button>
        <Button onClick={onSubmit} type="primary">
          {translate("button.update")}
        </Button>
      </Row>
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listWalletGroup: state?.WalletGroup?.listWalletGroup,
  }),
  {},
)(SaveWallet);
