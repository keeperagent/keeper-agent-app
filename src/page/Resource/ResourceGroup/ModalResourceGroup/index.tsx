import { useState, useEffect } from "react";
import { Drawer, Form } from "antd";
import { connect } from "react-redux";
import _ from "lodash";
import { RootState } from "@/redux/store";
import {
  actSaveSelectedResourceGroup,
  actSaveCreateResourceGroup,
  actSaveUpdateResourceGroup,
} from "@/redux/resourceGroup";
import {
  useUpdateResourceGroup,
  useCreateResourceGroup,
  useTranslation,
} from "@/hook";
import { NUMBER_OF_COLUMN } from "@/electron/constant";
import NameNoteField from "@/component/NameNoteField";
import PanelFooter from "@/component/PanelFooter";
import { IColumnConfig } from "@/component/ColumnEditor/util";
import ConfigForm from "./ConfigForm";

const ModalResourceGroup = (props: any) => {
  const { translate } = useTranslation();
  const { isModalOpen, setModalOpen, selectedResourceGroup } = props;
  const [config, setConfig] = useState<IColumnConfig>({});
  const [form] = Form.useForm();

  const {
    updateResourceGroup,
    loading: isUpdateLoading,
    isSuccess: isUpdateSuccess,
  } = useUpdateResourceGroup();
  const {
    createResourceGroup,
    loading: isCreateLoading,
    isSuccess: isCreateSuccess,
  } = useCreateResourceGroup();

  useEffect(() => {
    form.setFieldsValue({
      name: selectedResourceGroup?.name || "",
      note: selectedResourceGroup?.note || "",
    });

    setConfig(_.omit(selectedResourceGroup, ["id", "name", "note"]));
  }, [isModalOpen, selectedResourceGroup]);

  const onCloseModal = () => {
    setModalOpen(false);
    setTimeout(() => {
      props?.actSaveSelectedResourceGroup(null);
    }, 300);
  };

  useEffect(() => {
    if (!isUpdateLoading && isUpdateSuccess) {
      onCloseModal();
    }
  }, [isUpdateLoading, isUpdateSuccess]);

  useEffect(() => {
    if (!isCreateLoading && isCreateSuccess) {
      onCloseModal();
    }
  }, [isCreateLoading, isCreateSuccess]);

  const onSubmitForm = async () => {
    try {
      const { name, note } = await form.validateFields(["name", "note"]);

      if (selectedResourceGroup) {
        updateResourceGroup({
          name,
          note,
          id: selectedResourceGroup?.id,
          ...config,
        });
      } else {
        createResourceGroup({ name, note, ...config });
      }
    } catch {}
  };

  const getSummary = () => {
    const totalColumn = _.range(1, NUMBER_OF_COLUMN + 1).filter(
      (columnIndex) =>
        config?.[`col${columnIndex}Variable`] &&
        config?.[`col${columnIndex}Label`],
    ).length;

    if (totalColumn === 0) {
      return "";
    }
    const columnText =
      totalColumn === 1
        ? translate("resource.columnUnit")
        : translate("resource.columnsUnit");
    return `${totalColumn} ${columnText}`;
  };

  return (
    <Drawer
      open={isModalOpen}
      title={
        !selectedResourceGroup
          ? translate("resource.createGroup")
          : translate("resource.editGroup")
      }
      placement="right"
      size="74rem"
      onClose={onCloseModal}
      mask={{ closable: false }}
      destroyOnHidden
      footer={
        <PanelFooter
          summary={getSummary()}
          isUpdate={Boolean(selectedResourceGroup)}
          loading={isCreateLoading || isUpdateLoading}
          onCancel={onCloseModal}
          onSubmit={onSubmitForm}
        />
      }
    >
      <Form layout="vertical" form={form}>
        <NameNoteField namePlaceholder={translate("enterGroupName")} />
      </Form>

      <ConfigForm setConfig={setConfig} config={config} />
    </Drawer>
  );
};

export default connect(
  (state: RootState) => ({
    selectedResourceGroup: state?.ResourceGroup?.selectedResourceGroup,
  }),
  {
    actSaveSelectedResourceGroup,
    actSaveCreateResourceGroup,
    actSaveUpdateResourceGroup,
  },
)(ModalResourceGroup);
