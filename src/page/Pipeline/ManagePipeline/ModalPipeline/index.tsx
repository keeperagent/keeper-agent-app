import { useEffect, useMemo, useState } from "react";
import { Drawer, Form, Alert } from "antd";
import _ from "lodash";
import { uid } from "uid";
import { connect } from "react-redux";
import { useTranslation, useGetListRunningWorkflow } from "@/hook";
import { updateItemInList, deleteItemInList } from "@/service/util";
import { useCreatePipeline, useUpdatePipeline } from "@/hook";
import { actSetModalOpen, actSaveSelectedPipeline } from "@/redux/pipeline";
import { RootState } from "@/redux/store";
import {
  IPipeline,
  IPipelineStep,
  IRunningWorkflow,
  PipelineOnStepFailure,
} from "@/electron/type";
import NameNoteField from "@/component/NameNoteField";
import PanelFooter from "@/component/PanelFooter";
import SectionCard from "@/component/SectionCard";
import ListStep from "./ListStep";

export type IPipelineStepDraft = IPipelineStep & { draftId?: string };

const createDefaultPipelineStep = (): IPipelineStepDraft => ({
  timeout: 10,
  workflowId: null,
  order: 0,
  isEnabled: true,
  onStepFailure: PipelineOnStepFailure.STOP,
  draftId: uid(15),
});
const createEmptyListStep = (): IPipelineStepDraft[] => [
  createDefaultPipelineStep(),
];

interface IProps {
  isModalOpen: boolean;
  actSetModalOpen: (payload: boolean) => void;
  actSaveSelectedPipeline: (payload: IPipeline | null) => void;
  selectedPipeline: IPipeline | null;
  listRunningWorkflow: IRunningWorkflow[];
}

const ModalPipeline = (props: IProps) => {
  const { isModalOpen, selectedPipeline, listRunningWorkflow } = props;

  const [listStep, setListStep] = useState<IPipelineStepDraft[]>([]);

  const { translate } = useTranslation();
  const [form] = Form.useForm();
  const { getListRunningWorkflow, loading: isGetListRunningWorkflowLoading } =
    useGetListRunningWorkflow();

  const {
    loading: isCreateLoading,
    isSuccess: isCreateSuccess,
    createPipeline,
  } = useCreatePipeline();
  const {
    loading: isUpdateLoading,
    isSuccess: isUpdateSuccess,
    updatePipeline,
  } = useUpdatePipeline();

  useEffect(() => {
    if (isModalOpen) {
      getListRunningWorkflow();
    }
  }, [isModalOpen]);

  useEffect(() => {
    form.setFieldsValue({
      name: selectedPipeline?.name || "",
      note: selectedPipeline?.note || "",
    });
  }, [isModalOpen, selectedPipeline, form]);

  useEffect(() => {
    if (!selectedPipeline) {
      setListStep(createEmptyListStep());
    } else {
      setListStep(selectedPipeline?.listStep || createEmptyListStep());
    }
  }, [isModalOpen, selectedPipeline]);

  useEffect(() => {
    if (!isCreateLoading && isCreateSuccess) {
      onCloseModal();
    }
  }, [isCreateLoading, isCreateSuccess]);

  useEffect(() => {
    if (!isUpdateLoading && isUpdateSuccess) {
      onCloseModal();
    }
  }, [isUpdateLoading, isUpdateSuccess]);

  const onCloseModal = () => {
    props?.actSetModalOpen(false);

    setTimeout(() => {
      props?.actSaveSelectedPipeline(null);
    }, 300);
  };

  const onChangeStep = (job: IPipelineStep, index: number) => {
    setListStep(updateItemInList(index, listStep, job));
  };

  const onAddStep = (afterIndex?: number) => {
    if (afterIndex === undefined) {
      setListStep([...listStep, createDefaultPipelineStep()]);
      return;
    }

    const newListStep = [...listStep];
    newListStep.splice(afterIndex + 1, 0, createDefaultPipelineStep());
    setListStep(newListStep);
  };

  const onRemoveStep = (index: number) => {
    setListStep(deleteItemInList(index, listStep));
  };

  const isPipelineRunning = useMemo(() => {
    return (
      Boolean(selectedPipeline?.id) &&
      _.find(listRunningWorkflow, { pipelineId: selectedPipeline?.id }) !==
        undefined
    );
  }, [listRunningWorkflow, selectedPipeline]);

  const isCreatePipeline = useMemo(() => {
    return _.isEmpty(selectedPipeline);
  }, [selectedPipeline]);

  const onSubmitForm = async () => {
    try {
      const { name, note } = await form.validateFields(["name", "note"]);

      const data = {
        name,
        note,
        listStep: listStep?.map((job, index: number) => {
          const { draftId, ...stepData } = job;
          return { ...stepData, order: index };
        }),
      };

      if (selectedPipeline) {
        updatePipeline({ ...data, id: selectedPipeline?.id });
      } else {
        createPipeline(data);
      }
    } catch (error: any) {
      if (error?.errorFields) {
        form.scrollToField("name", { block: "center" });
      }
    }
  };

  const getSummary = () => {
    const totalStep = listStep.filter(
      (job) => job?.workflowId || job?.prompt,
    ).length;
    if (totalStep === 0) {
      return "";
    }

    const stepText =
      totalStep === 1
        ? translate("pipeline.stepUnit")
        : translate("pipeline.stepsUnit");
    return `${totalStep} ${stepText}`;
  };

  return (
    <Drawer
      open={isModalOpen}
      title={
        isCreatePipeline
          ? translate("pipeline.create")
          : translate("pipeline.update")
      }
      placement="right"
      size="48rem"
      onClose={onCloseModal}
      mask={{ closable: false }}
      destroyOnHidden
      footer={
        <PanelFooter
          summary={getSummary()}
          isUpdate={!isCreatePipeline}
          loading={
            isCreateLoading ||
            isUpdateLoading ||
            isGetListRunningWorkflowLoading
          }
          disabled={isPipelineRunning && !isCreatePipeline}
          onCancel={onCloseModal}
          onSubmit={onSubmitForm}
        />
      }
    >
      {!isCreatePipeline && isPipelineRunning && (
        <Alert
          type="warning"
          title={translate("pipeline.stopPipelineBeforeUpdate")}
          style={{ marginBottom: "1.5rem" }}
        />
      )}

      <Form
        layout="vertical"
        form={form}
        style={{ marginBottom: "var(--margin-bottom-small)" }}
      >
        <NameNoteField
          namePlaceholder={translate("pipeline.enterName")}
          isStacked
        />
      </Form>

      <SectionCard
        title={translate("pipeline.stepCount")}
        description={translate("pipeline.stepsDescription")}
      >
        <ListStep
          onChangeStep={onChangeStep}
          onAddStep={onAddStep}
          onRemoveStep={onRemoveStep}
          listStep={listStep}
        />
      </SectionCard>
    </Drawer>
  );
};

export default connect(
  (state: RootState) => ({
    isModalOpen: state?.Pipeline?.isModalOpen,
    selectedPipeline: state?.Pipeline?.selectedPipeline,
    listRunningWorkflow: state?.WorkflowRunner?.listRunningWorkflow || [],
  }),
  { actSetModalOpen, actSaveSelectedPipeline },
)(ModalPipeline);
