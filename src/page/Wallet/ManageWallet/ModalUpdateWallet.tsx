import { useEffect, useRef } from "react";
import { Modal, Form, Input } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { actSaveSelectedWallet } from "@/redux/wallet";
import { useUpdateWallet, useTranslation } from "@/hook";
import EncryptCard from "@/component/EncryptCard";
import { IWallet } from "@/electron/type";

const { TextArea } = Input;

type IModalUpdateWalletProps = {
  isModalOpen: boolean;
  setModalOpen: (value: boolean) => void;
  selectedWallet: IWallet | null;
  actSaveSelectedWallet: (value: IWallet | null) => void;
  viewKey: string; // key in the box above the table
};

const ModalUpdateWallet = (props: IModalUpdateWalletProps) => {
  const { isModalOpen, setModalOpen, selectedWallet, viewKey } = props;
  const { translate } = useTranslation();
  const [form] = Form.useForm();
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    updateWallet,
    loading: isUpdateLoading,
    isSuccess: isUpdateSuccess,
  } = useUpdateWallet();

  useEffect(() => {
    if (isModalOpen) {
      setTimeout(() => {
        inputRef?.current?.focus();
      }, 100);
    }

    const isEncrypted = Boolean(
      selectedWallet?.isOriginalEncrypted || selectedWallet?.isEncrypted,
    );
    // the key above the table opened this wallet, so it is the right key
    const isUnlocked = isEncrypted && !selectedWallet?.isEncrypted;

    form.setFieldsValue({
      address: selectedWallet?.address || null,
      phrase: selectedWallet?.phrase || null,
      privateKey: selectedWallet?.privateKey || null,
      isEncrypt: isEncrypted,
      encryptKey: isUnlocked ? viewKey : "",
    });
  }, [isModalOpen, form, selectedWallet]);

  const onCloseModal = () => {
    setModalOpen(false);

    setTimeout(() => {
      props?.actSaveSelectedWallet(null);
    }, 300);
  };

  useEffect(() => {
    if (!isUpdateLoading && isUpdateSuccess) {
      onCloseModal();
    }
  }, [isUpdateLoading, isUpdateSuccess]);

  const onSubmitForm = async () => {
    try {
      const { address, phrase, privateKey, encryptKey } =
        await form.validateFields([
          "address",
          "phrase",
          "privateKey",
          "encryptKey",
        ]);
      updateWallet(
        { address, phrase, id: selectedWallet?.id, privateKey },
        encryptKey,
        viewKey,
      );
    } catch {}
  };

  return (
    <Modal
      destroyOnHidden
      open={isModalOpen}
      title={translate("wallet.editWallet")}
      onCancel={onCloseModal}
      mask={{ closable: false }}
      okText={translate("button.update")}
      cancelText={translate("cancel")}
      width="45rem"
      onOk={onSubmitForm}
      confirmLoading={isUpdateLoading}
    >
      <Form layout="vertical" form={form} style={{ marginTop: "2rem" }}>
        <Form.Item label={`${translate("address")}:`} name="address">
          <Input.TextArea
            placeholder={translate("wallet.inputAddressPlaceholder")}
            className="custom-input"
            size="large"
            // @ts-ignore
            ref={inputRef}
            rows={2}
          />
        </Form.Item>

        <Form.Item label={`${translate("wallet.phrase")}:`} name="phrase">
          <TextArea
            placeholder={translate("wallet.enterPhrasePlaceholder")}
            rows={3}
            className="custom-input"
          />
        </Form.Item>

        <Form.Item
          label={`${translate("wallet.privateKey")}:`}
          name="privateKey"
        >
          <TextArea
            placeholder={translate("wallet.enterPrivateKey")}
            rows={3}
            className="custom-input"
          />
        </Form.Item>

        <EncryptCard
          title={translate("wallet.encryptWallet")}
          description={translate("wallet.encryptWalletDescription")}
          extendClass="encryptKey-update"
        />
      </Form>
    </Modal>
  );
};

export default connect(
  (state: RootState) => ({
    selectedWallet: state?.Wallet?.selectedWallet,
  }),
  {
    actSaveSelectedWallet,
  },
)(ModalUpdateWallet);
