import { useEffect, useMemo, useState } from "react";
import { Modal, Form, Row, Col, Button, Alert, message } from "antd";
import _ from "lodash";
import dayjs from "dayjs";
import { useGetListRunningWorkflow, useTranslation } from "@/hook";
import { updateItemInList, deleteItemInList } from "@/service/util";
import { useCreateSchedule, useUpdateSchedule } from "@/hook";
import { connect } from "react-redux";
import { actSetModalOpen, actSaveSelectedSchedule } from "@/redux/schedule";
import { RootState } from "@/redux/store";
import {
  ISchedule,
  IScheduleStep,
  IRunningWorkflow,
  ScheduleStepTargetType,
} from "@/electron/type";
import { SCHEDULE_REPEAT, SCHEDULE_REPEAT_PER_DAY } from "@/electron/constant";
import InfoForm from "./InfoForm";
import ListStep from "./ListStep";
import { Wrapper } from "./style";

const defaultScheduleStep: IScheduleStep = {
  targetType: ScheduleStepTargetType.WORKFLOW,
  targetId: undefined,
  campaignId: undefined,
  isEnabled: true,
};
const emptyScheduleStep: IScheduleStep[] = [defaultScheduleStep];

interface IProps {
  isModalOpen: boolean;
  actSetModalOpen: (payload: boolean) => void;
  actSaveSelectedSchedule: (payload: ISchedule | null) => void;
  selectedSchedule: ISchedule | null;
  listRunningWorkflow: IRunningWorkflow[];
}

const ModalSchedule = (props: IProps) => {
  const { isModalOpen, selectedSchedule, listRunningWorkflow } = props;

  const [isBtnLoading, setBtnLoading] = useState(false);
  const [listScheduleStep, setListScheduleStep] = useState<IScheduleStep[]>([]);
  const [repeatPerDay, setRepeatPerDay] = useState("");
  const [repeatMode, setRepeatMode] = useState("");
  const [useCronMode, setUseCronMode] = useState(false);

  const { translate } = useTranslation();
  const [form] = Form.useForm();
  const { getListRunningWorkflow, loading: isGetListRunningWorkflowLoading } =
    useGetListRunningWorkflow();

  const {
    loading: isCreateLoading,
    isSuccess: isCreateSuccess,
    createSchedule,
  } = useCreateSchedule();
  const {
    loading: isUpdateLoading,
    isSuccess: isUpdateSuccess,
    updateSchedule,
  } = useUpdateSchedule();

  useEffect(() => {
    if (isModalOpen) {
      getListRunningWorkflow();
    }
  }, [isModalOpen]);

  useEffect(() => {
    form.setFieldsValue({
      isActive: selectedSchedule ? selectedSchedule?.isActive : true,
      name: selectedSchedule?.name || "",
      pickerTime: selectedSchedule?.startTime
        ? dayjs(selectedSchedule.startTime)
        : null,
      repeat: selectedSchedule?.repeat || SCHEDULE_REPEAT.NO_REPEAT,
      repeatPerDay:
        selectedSchedule?.repeatPerDay || SCHEDULE_REPEAT_PER_DAY.ONCE_PER_DAY,
      durationBetweenRun: selectedSchedule?.durationBetweenRun || 15,
      note: selectedSchedule?.note || "",
      cronExpr: selectedSchedule?.cronExpr || "",
    });

    setRepeatPerDay(
      selectedSchedule?.repeatPerDay || SCHEDULE_REPEAT_PER_DAY.ONCE_PER_DAY,
    );
    setRepeatMode(selectedSchedule?.repeat || SCHEDULE_REPEAT.NO_REPEAT);
    setUseCronMode(Boolean(selectedSchedule?.cronExpr));
  }, [isModalOpen, selectedSchedule, form]);

  useEffect(() => {
    if (!selectedSchedule) {
      setListScheduleStep(emptyScheduleStep);
    }

    if (selectedSchedule) {
      setListScheduleStep(selectedSchedule?.listStep || emptyScheduleStep);
    }
  }, [isModalOpen, selectedSchedule]);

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

  const onSubmitForm = async () => {
    try {
      const listStep = listScheduleStep?.map((scheduleStep, index: number) => ({
        ...scheduleStep,
        order: index,
      }));

      const missingTarget = listStep?.find(
        (scheduleStep) => !scheduleStep.targetId,
      );
      if (missingTarget) {
        message.error(translate("schedule.stepMissingTarget"));
        return;
      }
      const missingCampaign = listStep?.find(
        (scheduleStep) =>
          scheduleStep.targetType === ScheduleStepTargetType.WORKFLOW &&
          !scheduleStep.campaignId,
      );
      if (missingCampaign) {
        message.error(translate("schedule.stepMissingCampaign"));
        return;
      }

      if (useCronMode) {
        const { name, cronExpr, isActive, note } = await form.validateFields([
          "name",
          "cronExpr",
          "isActive",
          "note",
        ]);
        setBtnLoading(true);
        const data = {
          name,
          cronExpr,
          isActive,
          note,
          // cron mode still needs a value for this NOT NULL column — it's unused once cronExpr
          // is set (register()'s `cronExpr || toCronExpr(schedule)` always picks cronExpr first)
          repeat: SCHEDULE_REPEAT.NO_REPEAT,
          listStep,
        };
        if (selectedSchedule) {
          updateSchedule({ ...data, id: selectedSchedule?.id });
        } else {
          createSchedule(data);
        }
        return;
      }

      const {
        name,
        pickerTime,
        repeat,
        isActive,
        repeatPerDay,
        durationBetweenRun,
        note,
      } = await form.validateFields([
        "name",
        "pickerTime",
        "repeat",
        "isActive",
        "repeatPerDay",
        "durationBetweenRun",
        "note",
      ]);
      setBtnLoading(true);

      let startTime: number;
      if (repeat === SCHEDULE_REPEAT.NO_REPEAT) {
        startTime = dayjs(pickerTime).valueOf();
      } else {
        const date = new Date();
        date.setHours(
          dayjs(pickerTime).hour(),
          dayjs(pickerTime).minute(),
          0,
          0,
        );
        startTime = date.getTime();
      }
      const data = {
        name,
        listStep,
        repeat,
        startTime,
        isActive,
        repeatPerDay,
        durationBetweenRun,
        note,
      };

      if (selectedSchedule) {
        updateSchedule({ ...data, id: selectedSchedule?.id });
      } else {
        createSchedule(data);
      }
    } catch {}
  };

  const onCloseModal = () => {
    props?.actSetModalOpen(false);
    props?.actSaveSelectedSchedule(null);
  };

  const onChangeScheduleStep = (scheduleStep: IScheduleStep, index: number) => {
    setListScheduleStep(
      updateItemInList(index, listScheduleStep, scheduleStep),
    );
  };

  const onAddScheduleStep = (afterIndex?: number) => {
    if (afterIndex === undefined) {
      setListScheduleStep([...listScheduleStep, defaultScheduleStep]);
      return;
    }

    const newListScheduleStep = [...listScheduleStep];
    newListScheduleStep.splice(afterIndex + 1, 0, defaultScheduleStep);
    setListScheduleStep(newListScheduleStep);
  };

  const onRemoveScheduleStep = (index: number) => {
    setListScheduleStep(deleteItemInList(index, listScheduleStep));
  };

  const isScheduleRunning = useMemo(() => {
    return (
      Boolean(selectedSchedule?.id) &&
      _.find(listRunningWorkflow, {
        scheduleId: selectedSchedule?.id,
      }) !== undefined
    );
  }, [listRunningWorkflow]);

  const isCreateStep = useMemo(() => {
    return _.isEmpty(selectedSchedule);
  }, [selectedSchedule]);

  return (
    <Modal
      title={
        isCreateStep
          ? translate("schedule.create")
          : translate("schedule.update")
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
            disabled={isScheduleRunning && !isCreateStep}
          >
            {selectedSchedule
              ? translate("button.update")
              : translate("button.createNew")}
          </Button>
        </Row>
      }
    >
      <Wrapper>
        <Row gutter={25}>
          <Col span={10}>
            <InfoForm
              form={form}
              setRepeatPerDay={setRepeatPerDay}
              repeatPerDay={repeatPerDay}
              setRepeatMode={setRepeatMode}
              repeatMode={repeatMode}
              useCronMode={useCronMode}
              setUseCronMode={setUseCronMode}
            />
          </Col>

          <Col span={14}>
            <div className="list-steps-label">
              {translate("pipeline.listSteps")}
            </div>

            <ListStep
              onChangeStep={onChangeScheduleStep}
              onAddStep={onAddScheduleStep}
              onRemoveStep={onRemoveScheduleStep}
              listStep={listScheduleStep}
            />
          </Col>
        </Row>

        {!isCreateStep && isScheduleRunning && (
          <Alert
            type="warning"
            title={translate("schedule.stopWorkflowBeforeUpdateSchedule")}
          />
        )}
      </Wrapper>
    </Modal>
  );
};

export default connect(
  (state: RootState) => ({
    isModalOpen: state?.Schedule?.isModalOpen,
    selectedSchedule: state?.Schedule?.selectedSchedule,
    listRunningWorkflow: state?.WorkflowRunner?.listRunningWorkflow || [],
  }),
  { actSetModalOpen, actSaveSelectedSchedule },
)(ModalSchedule);
