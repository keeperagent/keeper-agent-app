import { useEffect, useState } from "react";
import { Modal, Form, Select, Alert } from "antd";
import { connect } from "react-redux";
import _ from "lodash";
import { RootState } from "@/redux/store";
import { UploadFile, HoverLink } from "@/component";
import {
  useCreateSampleFile,
  useGetListWalletGroup,
  useImportWallet,
  useTranslation,
} from "@/hook";
import { actSetShouldShowUploadWalletHelpAlert } from "@/redux/preference";
import { actSaveSelectedWalletGroup } from "@/redux/walletGroup";
import { IFile } from "@/types/interface";
import { IWalletGroup } from "@/electron/type";
import { SAMPLE_FILE_TYPE } from "@/electron/constant";
import { EMPTY_STRING, FILE_TYPE } from "@/config/constant";
import EncryptCard from "@/component/EncryptCard";
import { ModalWrapper, OptionWrapper } from "./style";

const { Option } = Select;

let searchWalletGroupTimeOut: any = null;

const ModalImportWallet = (props: any) => {
  const { translate } = useTranslation();
  const {
    isModalOpen,
    setModalOpen,
    listWalletGroup,
    setShouldRefetch,
    selectedWalletGroup,
    showUploadWalletHelpAlert,
  } = props;
  const [listFile, setListFile] = useState<IFile[]>([]);
  const [form] = Form.useForm();
  const { getListWalletGroup } = useGetListWalletGroup();
  const { importWallet, loading, isSuccess } = useImportWallet();
  const { createSampleFile } = useCreateSampleFile();

  useEffect(() => {
    form.setFieldsValue({
      groupId: selectedWalletGroup?.id,
      isEncrypt: false,
      encryptKey: null,
    });
  }, [isModalOpen]);

  useEffect(() => {
    getListWalletGroup({
      page: 1,
      pageSize: 1000,
    });
  }, []);

  const onCloseModal = () => {
    setModalOpen(false);
    setListFile([]);

    form.setFieldsValue({
      groupId: null,
    });
  };

  const onSubmitForm = async () => {
    try {
      const { groupId, encryptKey } = await form.validateFields([
        "groupId",
        "encryptKey",
      ]);

      importWallet({
        groupId,
        listFilePath: listFile.map((file: IFile) => file?.path),
        encryptKey,
      });
    } catch {}
  };

  useEffect(() => {
    if (!loading && isSuccess) {
      setShouldRefetch(true);

      const { groupId } = form.getFieldsValue(["groupId"]);
      props?.actSaveSelectedWalletGroup(
        _.find(listWalletGroup, { id: groupId }) || null,
      );
      onCloseModal();
    }
  }, [loading, isSuccess]);

  const onSearchWalletGroup = (text: string) => {
    if (searchWalletGroupTimeOut) {
      clearTimeout(searchWalletGroupTimeOut);
    }
    searchWalletGroupTimeOut = setTimeout(() => {
      getListWalletGroup({ page: 1, pageSize: 1000, searchText: text });
    }, 200);
  };

  const onCloseAlert = () => {
    props?.actSetShouldShowUploadWalletHelpAlert(false);
  };

  return (
    <Modal
      destroyOnHidden
      open={isModalOpen}
      title={translate("wallet.importWallet")}
      onCancel={onCloseModal}
      mask={{ closable: false }}
      okText={translate("button.import")}
      cancelText={translate("cancel")}
      width="45rem"
      confirmLoading={loading}
      onOk={onSubmitForm}
    >
      <ModalWrapper>
        {showUploadWalletHelpAlert && (
          <Alert
            title={
              <span>
                {translate("alert.canImportMultipleFile")}.{" "}
                <span>{translate("alert.downloadSampleFile")}</span>{" "}
                <HoverLink
                  prefixString=""
                  postString=""
                  textLink="here"
                  onClick={() => createSampleFile(SAMPLE_FILE_TYPE.WALLET)}
                />
              </span>
            }
            type="info"
            showIcon
            style={{
              marginBottom: "var(--margin-bottom)",
            }}
            closable
            onClose={onCloseAlert}
          />
        )}

        <UploadFile
          listFile={listFile}
          setListFile={setListFile}
          listExt={[FILE_TYPE.XLSX]}
          mapErrorWithFile={{}}
        />

        <Form layout="vertical" form={form} style={{ marginTop: "1rem" }}>
          <Form.Item
            label={`${translate("groupName")}:`}
            name="groupId"
            rules={[
              {
                required: true,
                message: translate("form.requiredField"),
              },
            ]}
          >
            <Select
              placeholder={translate("wallet.importToWalletGroup")}
              size="large"
              className="custom-select"
              showSearch
              onSearch={onSearchWalletGroup}
              filterOption={false}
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

          <EncryptCard
            title={translate("wallet.encryptWallet")}
            description={translate("wallet.encryptWalletDescription")}
            extendClass="encryptKey"
          />
        </Form>
      </ModalWrapper>
    </Modal>
  );
};

export default connect(
  (state: RootState) => ({
    listWalletGroup: state?.WalletGroup?.listWalletGroup,
    selectedWalletGroup: state?.WalletGroup?.selectedWalletGroup,
    showUploadWalletHelpAlert: state?.Preference?.showUploadWalletHelpAlert,
  }),
  { actSaveSelectedWalletGroup, actSetShouldShowUploadWalletHelpAlert },
)(ModalImportWallet);
