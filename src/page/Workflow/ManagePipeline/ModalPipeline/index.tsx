import { useEffect, useMemo, useState } from "react";
import { Modal, Form, Input, Row, Button, Alert, Radio } from "antd";
import _ from "lodash";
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

const defaultPipelineStep: IPipelineStep = {
  timeout: 10,
  workflowId: null,
  order: 0,
  isEnabled: true,
};
const emptyListStep: IPipelineStep[] = [defaultPipelineStep];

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
  const [listStep, setListStep] = useState<IPipelineStep[]>([]);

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
      onStepFailure:
        selectedPipeline?.onStepFailure || PipelineOnStepFailure.STOP,
    });
  }, [isModalOpen, selectedPipeline, form]);

  useEffect(() => {
    if (!selectedPipeline) {
      setListStep(emptyListStep);
    } else {
      setListStep(selectedPipeline?.listStep || emptyListStep);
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

  const onAddStep = () => {
    setListStep([...listStep, defaultPipelineStep]);
  };

  const onRemoveStep = (index: number) => {
    setListStep(deleteItemInList(index, listStep));
  };

  const isPipelineRunning = useMemo(() => {
    return (
      _.find(listRunningWorkflow, { runId: selectedPipeline?.id }) !== undefined
    );
  }, [listRunningWorkflow, selectedPipeline]);

  const isCreatePipeline = useMemo(() => {
    return _.isEmpty(selectedPipeline);
  }, [selectedPipeline]);

  const onSubmitForm = async () => {
    try {
      const { name, note, onStepFailure } = await form.validateFields([
        "name",
        "note",
        "onStepFailure",
      ]);
      setBtnLoading(true);

      const data = {
        name,
        note,
        onStepFailure,
        listStep: listStep?.map((job, index: number) => ({
          ...job,
          order: index,
        })),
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
      width="50rem"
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
        <Form layout="vertical" form={form} className="info-form">
          <Form.Item
            label={`${translate("pipeline.name")}:`}
            name="name"
            rules={[
              { required: true, message: translate("form.requiredField") },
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
              rows={2}
              placeholder={translate("enterDescribe")}
            />
          </Form.Item>

          <div className="on-step-failure">
            <div className="label">{translate("pipeline.onStepFailure")}:</div>
            <Form.Item name="onStepFailure" noStyle>
              <Radio.Group>
                <Radio value={PipelineOnStepFailure.STOP}>
                  {translate("pipeline.stopPipeline")}
                </Radio>
                <Radio value={PipelineOnStepFailure.CONTINUE}>
                  {translate("pipeline.continueToNextStep")}
                </Radio>
              </Radio.Group>
            </Form.Item>
          </div>
        </Form>

        <div className="mental-model-hint">
          {translate("pipeline.sharedWalletsHint")}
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
