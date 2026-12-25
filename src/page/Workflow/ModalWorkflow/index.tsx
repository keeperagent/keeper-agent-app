import { useState, useEffect } from "react";
import { Modal, Form, Row, Button, Steps } from "antd";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { RootState } from "@/redux/store";
import { actSaveSelectedWorkflow } from "@/redux/workflow";
import { useCreateWorkflow, useUpdateWorkflow, useTranslation } from "@/hook";
import { deleteItemInList, updateItemInList } from "@/service/util";
import { IWorkflowVariable } from "@/electron/type";
import InfoForm from "./InfoForm";
import ListVariable from "./ListVariable";

const defaultVariable: IWorkflowVariable = {
  variable: "",
  value: "",
};
const emptyListVariable: IWorkflowVariable[] = [defaultVariable];

const ModalWorkflow = (props: any) => {
  const { translate } = useTranslation();
  const { isModalOpen, setModalOpen, selectedWorkflow } = props;
  const [isBtnLoading, setBtnLoading] = useState(false);
  const [listVariable, setListVariable] = useState<IWorkflowVariable[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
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
    setCurrentStep(0);
  }, [isModalOpen, form, selectedWorkflow]);

  useEffect(() => {
    if (!isModalOpen) {
      return;
    }
    if (!selectedWorkflow) {
      setListVariable(emptyListVariable);
    }

    if (selectedWorkflow) {
      setListVariable(
        selectedWorkflow?.listVariable?.length > 0
          ? selectedWorkflow?.listVariable
          : emptyListVariable,
      );
    }
  }, [isModalOpen, selectedWorkflow]);

  const onCloseModal = () => {
    setModalOpen(false);
    setBtnLoading(false);

    setTimeout(() => {
      props?.actSaveSelectedWorkflow(null);
    }, 300);
  };

  const onCloseAfterCreate = () => {
    setModalOpen(false);
    setBtnLoading(false);
  };

  useEffect(() => {
    if (!isUpdateLoading && isUpdateSuccess) {
      setBtnLoading(false);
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
      setBtnLoading(true);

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
          setBtnLoading(false);
          return;
        }
        onCloseAfterCreate();
        navigate(`${pathname}?workflowId=${createdWorkflow.id}`);
      }
    } catch {}
  };

  const goBackStep = () => {
    setCurrentStep(currentStep - 1);
  };

  const goNextStep = async () => {
    try {
      await form.validateFields(["name", "note"]);
      setCurrentStep(currentStep + 1);
    } catch {}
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

  const onChangeStep = (step: number) => {
    if (step > currentStep) {
      goNextStep();
      return;
    }
    setCurrentStep(step);
  };

  return (
    <Modal
      open={isModalOpen}
      title={
        !selectedWorkflow
          ? translate("workflow.createWorkflow")
          : translate("workflow.editWorkflow")
      }
      onCancel={onCloseModal}
      mask={{ closable: false }}
      okText={
        !selectedWorkflow
          ? translate("button.createNew")
          : translate("button.update")
      }
      cancelText={translate("cancel")}
      width="45rem"
      confirmLoading={isBtnLoading}
      style={{ top: "5rem" }}
      footer={
        <Row justify="end">
          {currentStep === 1 && (
            <Button
              onClick={goBackStep}
              style={{ marginRight: "var(--margin-right)" }}
            >
              {translate("back")}
            </Button>
          )}

          {currentStep === 0 && (
            <Button
              onClick={goNextStep}
              style={{ marginRight: "var(--margin-right)" }}
            >
              {translate("next")}
            </Button>
          )}

          <Button
            type="primary"
            onClick={onSubmitForm}
            loading={isCreateLoading || isUpdateLoading}
          >
            {selectedWorkflow
              ? translate("button.update")
              : translate("button.createNew")}
          </Button>
        </Row>
      }
    >
      <Form layout="vertical" form={form} style={{ marginTop: "2rem" }}>
        <Steps
          onChange={onChangeStep}
          current={currentStep}
          labelPlacement="vertical"
          items={[
            {
              title: translate("info"),
            },
            {
              title: translate("config"),
            },
          ]}
          size="small"
          style={{ padding: "0 5rem", marginBottom: "var(--margin-bottom)" }}
        />

        {currentStep === 0 && <InfoForm />}
        {currentStep === 1 && (
          <ListVariable
            onChangeVariable={onChangeVariable}
            onAddVariable={onAddVariable}
            onRemoveVariable={onRemoveVariable}
            listVariable={listVariable}
          />
        )}
      </Form>
    </Modal>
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
