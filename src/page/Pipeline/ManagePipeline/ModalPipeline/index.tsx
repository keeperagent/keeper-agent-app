import { useEffect, useMemo, useState } from "react";
import { Modal, Form, Input, Row, Col, Button, Alert } from "antd";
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
import ListStep from "./ListStep";
import { Wrapper } from "./style";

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

  const [isBtnLoading, setBtnLoading] = useState(false);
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
      setBtnLoading(false);
      onCloseModal();
    }
  }, [isCreateLoading, isCreateSuccess]);

  useEffect(() => {
    if (!isUpdateLoading && isUpdateSuccess) {
      setBtnLoading(false);
      onCloseModal();
    }
  }, [isUpdateLoading, isUpdateSuccess]);

  const onCloseModal = () => {
    props?.actSetModalOpen(false);
    props?.actSaveSelectedPipeline(null);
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
      setBtnLoading(true);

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
    } catch {}
  };

  return (
    <Modal
      title={
        isCreatePipeline
          ? translate("pipeline.create")
          : translate("pipeline.update")
      }
      open={isModalOpen}
      destroyOnHidden={true}
      mask={{ closable: true }}
      width="85rem"
      style={{ top: "6rem" }}
      onCancel={onCloseModal}
      confirmLoading={isBtnLoading}
      footer={
        <Row justify="end">
          <Button
            type="primary"
            onClick={onSubmitForm}
            loading={
              isCreateLoading ||
              isUpdateLoading ||
              isGetListRunningWorkflowLoading
            }
            disabled={isPipelineRunning && !isCreatePipeline}
          >
            {selectedPipeline
              ? translate("button.update")
              : translate("button.createNew")}
          </Button>
        </Row>
      }
    >
      <Wrapper>
        <Row gutter={25}>
          <Col span={10} className="left-column">
            <Form layout="vertical" form={form}>
              <Form.Item
                label={`${translate("pipeline.name")}:`}
                name="name"
                rules={[
                  {
                    required: true,
                    message: translate("form.requiredField"),
                  },
                ]}
              >
                <Input
                  className="custom-input"
                  size="large"
                  placeholder={translate("pipeline.name")}
                />
              </Form.Item>

              <Form.Item label={`${translate("describe")}:`} name="note">
                <Input.TextArea
                  className="custom-input"
                  rows={5}
                  placeholder={translate("enterDescribe")}
                />
              </Form.Item>
            </Form>
          </Col>

          <Col span={14}>
            <div className="list-steps-label">
              {translate("pipeline.listSteps")}
            </div>

            <ListStep
              onChangeStep={onChangeStep}
              onAddStep={onAddStep}
              onRemoveStep={onRemoveStep}
              listStep={listStep}
            />

            {!isCreatePipeline && isPipelineRunning && (
              <Alert
                type="warning"
                message={translate("pipeline.stopPipelineBeforeUpdate")}
              />
            )}
          </Col>
        </Row>
      </Wrapper>
    </Modal>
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
