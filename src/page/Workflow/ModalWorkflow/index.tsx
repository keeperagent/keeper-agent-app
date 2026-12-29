import { useState, useEffect } from "react";
import { Drawer, Form } from "antd";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { RootState } from "@/redux/store";
import { actSaveSelectedWorkflow } from "@/redux/workflow";
import { useCreateWorkflow, useUpdateWorkflow, useTranslation } from "@/hook";
import { deleteItemInList, updateItemInList } from "@/service/util";
import { IWorkflowVariable } from "@/electron/type";
import NameNoteField from "@/component/NameNoteField";
import PanelFooter from "@/component/PanelFooter";
import SectionCard from "@/component/SectionCard";
import GroupField from "./GroupField";
import ListVariable from "./ListVariable";

const defaultVariable: IWorkflowVariable = {
  variable: "",
  value: "",
};
const emptyListVariable: IWorkflowVariable[] = [defaultVariable];

const ModalWorkflow = (props: any) => {
  const { translate } = useTranslation();
  const { isModalOpen, setModalOpen, selectedWorkflow } = props;
  const [listVariable, setListVariable] = useState<IWorkflowVariable[]>([]);
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const {
    updateWorkflow,
    loading: isUpdateLoading,
    isSuccess: isUpdateSuccess,
  } = useUpdateWorkflow();
  const { createWorkflow, loading: isCreateLoading } = useCreateWorkflow();

  useEffect(() => {
    if (!isModalOpen) {
      return;
    }
    form.setFieldsValue({
      name: selectedWorkflow?.name || "",
      note: selectedWorkflow?.note || "",
      groupId: selectedWorkflow?.groupId || null,
    });
  }, [isModalOpen, form, selectedWorkflow]);

  useEffect(() => {
    if (!isModalOpen) {
      return;
    }

    const hasVariable = selectedWorkflow?.listVariable?.length > 0;
    setListVariable(
      hasVariable ? selectedWorkflow?.listVariable : emptyListVariable,
    );
  }, [isModalOpen, selectedWorkflow]);

  const onCloseModal = () => {
    setModalOpen(false);

    setTimeout(() => {
      props?.actSaveSelectedWorkflow(null);
    }, 300);
  };

  const onCloseAfterCreate = () => {
    setModalOpen(false);
  };

  useEffect(() => {
    if (!isUpdateLoading && isUpdateSuccess) {
      onCloseModal();
    }
  }, [isUpdateLoading, isUpdateSuccess]);

  const onSubmitForm = async () => {
    try {
      const { name, note, groupId } = await form.validateFields([
        "name",
        "note",
        "groupId",
      ]);

      if (selectedWorkflow) {
        await updateWorkflow({
          name,
          note,
          groupId: groupId || null,
          listVariable,
          id: selectedWorkflow?.id,
        });
      } else {
        const createdWorkflow = await createWorkflow({
          name,
          note,
          groupId: groupId || null,
          listVariable: listVariable.filter((item) => item.variable),
          isFullScreen: true,
        });
        if (!createdWorkflow?.id) {
          return;
        }
        onCloseAfterCreate();
        navigate(`${pathname}?workflowId=${createdWorkflow.id}`);
      }
    } catch (error: any) {
      if (error?.errorFields) {
        form.scrollToField("name", { block: "center" });
      }
    }
  };

  const onChangeVariable = (variable: IWorkflowVariable, index: number) => {
    setListVariable(updateItemInList(index, listVariable, variable));
  };

  const onAddVariable = (index: number) => {
    setListVariable([
      ...listVariable.slice(0, index + 1),
      { variable: "", value: "" },
      ...listVariable.slice(index + 1),
    ]);
  };

  const onRemoveVariable = (index: number) => {
    setListVariable(deleteItemInList(index, listVariable));
  };

  const getSummary = () => {
    const totalVariable = listVariable.filter((item) => item?.variable).length;
    if (totalVariable === 0) {
      return "";
    }

    const variableText =
      totalVariable === 1
        ? translate("workflow.variableUnit")
        : translate("workflow.variablesUnit");
    return `${totalVariable} ${variableText}`;
  };

  return (
    <Drawer
      open={isModalOpen}
      title={
        !selectedWorkflow
          ? translate("workflow.createWorkflow")
          : translate("workflow.editWorkflow")
      }
      placement="right"
      size="48rem"
      onClose={onCloseModal}
      mask={{ closable: false }}
      destroyOnHidden
      footer={
        <PanelFooter
          summary={getSummary()}
          isUpdate={Boolean(selectedWorkflow)}
          loading={isCreateLoading || isUpdateLoading}
          onCancel={onCloseModal}
          onSubmit={onSubmitForm}
        />
      }
    >
      <Form layout="vertical" form={form}>
        <NameNoteField
          namePlaceholder={translate("workflow.enterNameWorkflow")}
          isStacked
        />
        <div style={{ marginBottom: "var(--margin-bottom-large)" }}>
          <GroupField />
        </div>

        <SectionCard
          title={translate("workflow.variables")}
          description={translate("workflow.variablesDescription")}
        >
          <ListVariable
            onChangeVariable={onChangeVariable}
            onAddVariable={onAddVariable}
            onRemoveVariable={onRemoveVariable}
            listVariable={listVariable}
          />
        </SectionCard>
      </Form>
    </Drawer>
  );
};

export default connect(
  (state: RootState) => ({
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
  }),
  {
    actSaveSelectedWorkflow,
  },
)(ModalWorkflow);
