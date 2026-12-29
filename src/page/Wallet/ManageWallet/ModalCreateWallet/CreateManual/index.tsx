import { useEffect, useRef } from "react";
import { Form, Input, Button, Select } from "antd";
import { connect } from "react-redux";
import _ from "lodash";
import { useCreateWallet, useGetListWalletGroup, useTranslation } from "@/hook";
import { RootState } from "@/redux/store";
import { IWalletGroup } from "@/electron/type";
import { actSaveSelectedWalletGroup } from "@/redux/walletGroup";
import { FormWrapper, OptionWrapper } from "./style";
import EncryptCard from "@/component/EncryptCard";
import { EMPTY_STRING } from "@/config/constant";

const { Option } = Select;
const { TextArea } = Input;
let searchWalletGroupTimeOut: any = null;

type ICreateManualProps = {
  listWalletGroup: IWalletGroup[];
  selectedWalletGroup: IWalletGroup | null;
  setModalOpen: (value: boolean) => void;
  isModalOpen: boolean;
  actSaveSelectedWalletGroup: (value: IWalletGroup | null) => void;
};

const CreateManual = (props: ICreateManualProps) => {
  const { translate } = useTranslation();
  const { listWalletGroup, selectedWalletGroup, setModalOpen, isModalOpen } =
    props;
  const [form] = Form.useForm();
  const inputRef = useRef<HTMLInputElement>(null);
  const { getListWalletGroup } = useGetListWalletGroup();
  const { createWallet, loading, isSuccess } = useCreateWallet();

  useEffect(() => {
    getListWalletGroup({
      page: 1,
      pageSize: 1000,
    });

    return () => {
      searchWalletGroupTimeOut = null;
    };
  }, []);

  useEffect(() => {
    if (isModalOpen && !searchWalletGroupTimeOut) {
      setTimeout(() => {
        inputRef?.current?.focus();
      }, 100);
    }
  }, [isModalOpen, selectedWalletGroup]);

  useEffect(() => {
    form.setFieldsValue({
      groupId: selectedWalletGroup?.id,
      address: "",
      phrase: "",
      privateKey: "",
      isEncrypt: false,
      encryptKey: "",
    });
  }, [isModalOpen, selectedWalletGroup, form]);

  useEffect(() => {
    if (!loading && isSuccess) {
      setModalOpen(false);

      const { groupId } = form.getFieldsValue(["groupId"]);
      props?.actSaveSelectedWalletGroup(
        _.find(listWalletGroup, { id: groupId }) || null,
      );
    }
  }, [loading, isSuccess]);

  const onSubmitForm = async () => {
    try {
      const { address, phrase, groupId, privateKey, encryptKey } =
        await form.validateFields([
          "address",
          "phrase",
          "groupId",
          "privateKey",
          "encryptKey",
        ]);
      createWallet({ address, phrase, groupId, privateKey }, encryptKey);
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
    <FormWrapper>
      <Form
        layout="vertical"
        form={form}
        style={{ marginTop: "2rem", width: "100%" }}
      >
        <Form.Item
          label={`${translate("wallet.walletGroup")}:`}
          name="groupId"
          rules={[
            {
              required: true,
              message: translate("form.requiredField"),
            },
          ]}
        >
          <Select
            placeholder={translate("wallet.belongWallet")}
            size="large"
            className="custom-select"
            allowClear={true}
            showSearch
            onSearch={onSearchWalletGroup}
            filterOption={false}
            optionLabelProp="label"
          >
            {listWalletGroup?.map((group: IWalletGroup) => (
              <Option key={group?.id} value={group?.id} label={group?.name}>
                <OptionWrapper>
                  <div className="name">{group?.name}</div>
                  <div className="description">
                    {group?.note || EMPTY_STRING}
                  </div>
                </OptionWrapper>
              </Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item label={`${translate("address")}:`} name="address">
          <Input
            placeholder={translate("wallet.inputAddressPlaceholder")}
            className="custom-input"
            size="large"
            // @ts-ignore
            ref={inputRef}
          />
        </Form.Item>

        <Form.Item label={`${translate("wallet.phrase")}:`} name="phrase">
          <TextArea
            placeholder={translate("wallet.enterPhrasePlaceholder")}
            rows={2}
            className="custom-input"
          />
        </Form.Item>

        <Form.Item
          label={`${translate("wallet.privateKey")}:`}
          name="privateKey"
        >
          <TextArea
            placeholder={translate("wallet.enterPrivateKey")}
            rows={2}
            className="custom-input"
          />
        </Form.Item>

        <EncryptCard
          title={translate("wallet.encryptWallet")}
          description={translate("wallet.encryptWalletDescription")}
          extendClass="encryptKey-manual"
        />
      </Form>

      <div className="list-button">
        <Button onClick={() => setModalOpen(false)}>
          {translate("cancel")}
        </Button>
        <Button type="primary" onClick={onSubmitForm} loading={loading}>
          {translate("button.createNew")}
        </Button>
      </div>
    </FormWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listWalletGroup: state?.WalletGroup?.listWalletGroup,
    selectedWalletGroup: state?.WalletGroup?.selectedWalletGroup,
  }),
  { actSaveSelectedWalletGroup },
)(CreateManual);
