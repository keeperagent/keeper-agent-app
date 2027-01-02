import { useEffect, useState, Fragment } from "react";
import _ from "lodash";
import { Modal, Form, Input } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { actSaveSelectedCampaign } from "@/redux/campaign";
import { useUpdateCampaign, useTranslation } from "@/hook";
import { UploadButton } from "@/component/Button";
import SectionCard from "@/component/SectionCard";
import ColumnEditor from "@/component/ColumnEditor";
import {
  DEFAULT_COLUMN_ORDER,
  IColumnConfig,
} from "@/component/ColumnEditor/util";
import ModalImportCampaign from "../ModalImportCampaign";
import ModalExportCampaign from "../ModalExportCampaign";
import { NUMBER_OF_COLUMN } from "@/electron/constant";

const { TextArea } = Input;

const ModalConfig = (props: any) => {
  const { translate } = useTranslation();
  const { isModalOpen, setModalOpen, selectedCampaign } = props;
  const [isBtnLoading, setBtnLoading] = useState(false);
  const [config, setConfig] = useState<IColumnConfig>({});
  const [columnOrder, setColumnOrder] =
    useState<string[]>(DEFAULT_COLUMN_ORDER);

  const [form] = Form.useForm();
  const { updateCampaign, loading, isSuccess } = useUpdateCampaign();
  const [isModalImportConfigOpen, setModalImportConfigOpen] = useState(false);
  const [isModalExportConfigOpen, setModalExportConfigOpen] = useState(false);

  useEffect(() => {
    if (!isModalOpen) {
      return;
    }

    form.setFieldsValue({
      defaultOpenUrl: selectedCampaign?.defaultOpenUrl,
      listTokenAddress: selectedCampaign?.listTokenAddress,
    });

    const columnKeys = Array.from({ length: NUMBER_OF_COLUMN }, (_, i) => {
      const num = i + 1;
      return [`col${num}Variable`, `col${num}Label`];
    }).flat();

    setConfig(_.pick(selectedCampaign, columnKeys));

    setColumnOrder(
      selectedCampaign?.columnOrder?.length === NUMBER_OF_COLUMN
        ? selectedCampaign.columnOrder
        : DEFAULT_COLUMN_ORDER,
    );
  }, [isModalOpen, form, selectedCampaign]);

  useEffect(() => {
    if (!loading && isSuccess) {
      setBtnLoading(false);
      onCloseModal();
    }
  }, [loading, isSuccess]);

  const onCloseModal = () => {
    setModalOpen(false);
  };

  const onSubmitForm = async () => {
    try {
      const { defaultOpenUrl, listTokenAddress } = await form.validateFields([
        "defaultOpenUrl",
        "listTokenAddress",
      ]);

      const updatedData = {
        id: selectedCampaign?.id,
        defaultOpenUrl,
        listTokenAddress,
        columnOrder,
        ...config,
      };
      updateCampaign(updatedData);
      props?.actSaveSelectedCampaign({
        ...selectedCampaign,
        defaultOpenUrl,
        listTokenAddress,
        columnOrder,
        ...config,
      });
    } catch {}
  };

  const onOpenModalImportConfig = (_event: any) => {
    setModalImportConfigOpen(true);
  };

  const onOpenModalExportConfig = () => {
    setModalExportConfigOpen(true);
  };

  return (
    <Fragment>
      <Modal
        destroyOnHidden
        open={isModalOpen}
        onCancel={onCloseModal}
        title={translate("campaign.configSubColumn")}
        mask={{ closable: false }}
        width="77rem"
        style={{ top: "7rem" }}
        confirmLoading={isBtnLoading}
        onOk={onSubmitForm}
        okText={translate("button.update")}
        cancelText={translate("cancel")}
      >
        <Form
          form={form}
          layout="vertical"
          style={{ marginTop: "2rem", marginBottom: "2.4rem" }}
        >
          <Form.Item
            label={`${translate("campaign.defaultOpenUrl")}:`}
            name="defaultOpenUrl"
          >
            <TextArea
              className="custom-input"
              size="large"
              placeholder={translate("workflow.enterValidateLinkURL")}
            />
          </Form.Item>

          <Form.Item
            label={`${translate("campaign.tokenToCount")}:`}
            name="listTokenAddress"
            tooltip={translate("campaign.tokenToCountTooltip")}
          >
            <TextArea
              className="custom-input"
              size="large"
              autoSize={{ minRows: 2, maxRows: 6 }}
              placeholder={translate("campaign.enterTokenToCount")}
            />
          </Form.Item>

          <SectionCard
            title={translate("campaign.additionalColumn")}
            description={translate("campaign.additionalColumnDescription")}
            extra={
              <Fragment>
                <UploadButton
                  text="Import"
                  onClick={onOpenModalImportConfig}
                  isUploadButton={false}
                  style={{ zoom: 0.8 }}
                />

                <UploadButton
                  text="Export"
                  onClick={onOpenModalExportConfig}
                  isUploadButton={true}
                  style={{ zoom: 0.8 }}
                />
              </Fragment>
            }
          >
            <ColumnEditor
              isAutoFocus={isModalOpen}
              setConfig={setConfig}
              config={config}
              columnOrder={columnOrder}
              setColumnOrder={setColumnOrder}
            />
          </SectionCard>
        </Form>
      </Modal>

      <ModalImportCampaign
        isModalOpen={isModalImportConfigOpen}
        setModalOpen={setModalImportConfigOpen}
      />
      <ModalExportCampaign
        isModalOpen={isModalExportConfigOpen}
        setModalOpen={setModalExportConfigOpen}
      />
    </Fragment>
  );
};

export default connect(
  (state: RootState) => ({
    selectedCampaign: state?.Campaign?.selectedCampaign,
  }),
  { actSaveSelectedCampaign },
)(ModalConfig);
