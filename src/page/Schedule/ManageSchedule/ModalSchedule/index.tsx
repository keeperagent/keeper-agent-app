import { useEffect, useMemo, useState } from "react";
import { Drawer, Form, Alert, message } from "antd";
import _ from "lodash";
import dayjs from "dayjs";
import cronstrue from "cronstrue";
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
import NameNoteField from "@/component/NameNoteField";
import PanelFooter from "@/component/PanelFooter";
import SectionCard from "@/component/SectionCard";
import TriggerForm from "./TriggerForm";
import ListStep from "./ListStep";

const defaultScheduleStep: IScheduleStep = {
  targetType: ScheduleStepTargetType.WORKFLOW,
  targetId: undefined,
  campaignId: undefined,
  isEnabled: true,
};
const emptyScheduleStep: IScheduleStep[] = [defaultScheduleStep];

// Example: "0 9 * * *" -> "At 09:00 AM". Empty when the cron is not valid
const getCronText = (cronExpr?: string) => {
  if (!cronExpr) {
    return "";
  }
  try {
    return cronstrue.toString(cronExpr);
  } catch {
    return "";
  }
};

interface IProps {
  isModalOpen: boolean;
  actSetModalOpen: (payload: boolean) => void;
  actSaveSelectedSchedule: (payload: ISchedule | null) => void;
  selectedSchedule: ISchedule | null;
  listRunningWorkflow: IRunningWorkflow[];
}

const ModalSchedule = (props: IProps) => {
  const { isModalOpen, selectedSchedule, listRunningWorkflow } = props;

  const [listScheduleStep, setListScheduleStep] = useState<IScheduleStep[]>([]);
  const [repeatPerDay, setRepeatPerDay] = useState("");
  const [repeatMode, setRepeatMode] = useState("");
  const [useCronMode, setUseCronMode] = useState(false);

  const { translate } = useTranslation();
  const [form] = Form.useForm();
  // preserve: also read the field that is hidden in the other mode
  const cronExpr = Form.useWatch("cronExpr", { form, preserve: true });
  const pickerTime = Form.useWatch("pickerTime", { form, preserve: true });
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
      onCloseModal();
    }
  }, [isCreateLoading, isCreateSuccess]);

  useEffect(() => {
    if (!isUpdateLoading && isUpdateSuccess) {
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

      let startTime: number;
      if (repeat === SCHEDULE_REPEAT.NO_REPEAT) {
        // no seconds: at 23:53:00 the app would think 23:53:10 is too early
        startTime = dayjs(pickerTime).startOf("minute").valueOf();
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
        // remove the old cron, because a saved cron always wins over the normal time
        cronExpr: null,
        isActive,
        repeatPerDay,
        durationBetweenRun,
        note,
        // a "No repeat" schedule that already ran can run again on a new date
        ...(startTime > Date.now() && { isCompleted: false }),
      };

      if (selectedSchedule) {
        updateSchedule({ ...data, id: selectedSchedule?.id });
      } else {
        createSchedule(data);
      }
    } catch (error: any) {
      const firstErrorField = error?.errorFields?.[0]?.name;
      if (firstErrorField) {
        form.scrollToField(firstErrorField, { block: "center" });
      }
    }
  };

  const onCloseModal = () => {
    props?.actSetModalOpen(false);

    // after the panel is closed, or its title changes while it slides out
    setTimeout(() => {
      props?.actSaveSelectedSchedule(null);
    }, 300);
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
  }, [listRunningWorkflow, selectedSchedule]);

  const isCreateStep = useMemo(() => {
    return _.isEmpty(selectedSchedule);
  }, [selectedSchedule]);

  // Example: "Every day at 09:30"
  const getTimeText = () => {
    if (useCronMode) {
      return getCronText(cronExpr);
    }
    if (!pickerTime) {
      return "";
    }
    if (repeatMode === SCHEDULE_REPEAT.NO_REPEAT) {
      return dayjs(pickerTime).format("YYYY-MM-DD HH:mm");
    }

    let dayText = translate("schedule.everyDay");
    if (repeatMode === SCHEDULE_REPEAT.ODD_DAY) {
      dayText = translate("schedule.oddDay");
    } else if (repeatMode === SCHEDULE_REPEAT.EVEN_DAY) {
      dayText = translate("schedule.evenDay");
    }

    // many times a day: this is only the time of the first run
    const timeWord =
      repeatPerDay === SCHEDULE_REPEAT_PER_DAY.MANY_TIME_PER_DAY
        ? translate("schedule.from")
        : translate("schedule.at");
    return `${dayText} ${timeWord} ${dayjs(pickerTime).format("HH:mm")}`;
  };

  // Example: "2 steps". A step without a workflow or a pipeline is not counted
  const getStepText = () => {
    const totalStep = listScheduleStep.filter(
      (scheduleStep) => scheduleStep?.targetId,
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
        isCreateStep
          ? translate("schedule.create")
          : translate("schedule.update")
      }
      placement="right"
      size="48rem"
      onClose={onCloseModal}
      mask={{ closable: false }}
      destroyOnHidden
      footer={
        <PanelFooter
          summary={[getTimeText(), getStepText()].filter(Boolean).join(" · ")}
          isUpdate={!isCreateStep}
          loading={
            isCreateLoading ||
            isUpdateLoading ||
            isGetListRunningWorkflowLoading
          }
          disabled={isScheduleRunning && !isCreateStep}
          onCancel={onCloseModal}
          onSubmit={onSubmitForm}
        />
      }
    >
      {!isCreateStep && isScheduleRunning && (
        <Alert
          type="warning"
          title={translate("schedule.stopWorkflowBeforeUpdateSchedule")}
          style={{ marginBottom: "1.5rem" }}
        />
      )}

      <Form layout="vertical" form={form}>
        <div style={{ marginBottom: "var(--margin-bottom-small)" }}>
          <NameNoteField
            namePlaceholder={translate("schedule.namePlaceholder")}
            isStacked
          />
        </div>

        <TriggerForm
          cronPreview={getCronText(cronExpr)}
          setRepeatPerDay={setRepeatPerDay}
          repeatPerDay={repeatPerDay}
          setRepeatMode={setRepeatMode}
          repeatMode={repeatMode}
          useCronMode={useCronMode}
          setUseCronMode={setUseCronMode}
        />
      </Form>

      <SectionCard
        title={translate("schedule.whatToRun")}
        description={translate("pipeline.stepsDescription")}
      >
        <ListStep
          onChangeStep={onChangeScheduleStep}
          onAddStep={onAddScheduleStep}
          onRemoveStep={onRemoveScheduleStep}
          listStep={listScheduleStep}
        />
      </SectionCard>
    </Drawer>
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
