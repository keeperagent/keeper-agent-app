import { Fragment } from "react";
import { Form, Input, DatePicker, Select, Segmented, InputNumber } from "antd";
import dayjs, { Dayjs } from "dayjs";
import cronstrue from "cronstrue";
import { useTranslation } from "@/hook";
import { SCHEDULE_REPEAT, SCHEDULE_REPEAT_PER_DAY } from "@/electron/constant";
import SectionCard from "@/component/SectionCard";
import SwitchRow from "@/component/SwitchRow";
import { CronPreview } from "./style";

interface IProps {
  cronPreview: string;
  repeatPerDay: string;
  setRepeatPerDay: (value: string) => void;
  repeatMode: string;
  setRepeatMode: (value: string) => void;
  useCronMode: boolean;
  setUseCronMode: (value: boolean) => void;
}

const { Option } = Select;

const TRIGGER_MODE = {
  REPEAT: "repeat",
  CRON: "cron",
};

// "When to run" card. Put it inside a <Form>
const TriggerForm = (props: IProps) => {
  const {
    cronPreview,
    repeatPerDay,
    setRepeatPerDay,
    repeatMode,
    setRepeatMode,
    useCronMode,
    setUseCronMode,
  } = props;
  const { translate } = useTranslation();

  const onChangeRepeatPerDay = (value: string) => {
    setRepeatPerDay(value);
  };

  const onChangeRepeatMode = (value: string) => {
    setRepeatMode(value);
  };

  const disablePastDate = (current: Dayjs) => {
    return Boolean(current) && current.isBefore(dayjs().startOf("day"));
  };

  return (
    <SectionCard
      title={translate("schedule.whenToRun")}
      description={translate("schedule.whenToRunDescription")}
    >
      <Form.Item label={`${translate("schedule.triggerMode")}:`} required>
        <Segmented
          options={[
            {
              label: translate("schedule.byDate"),
              value: TRIGGER_MODE.REPEAT,
            },
            {
              label: translate("schedule.cronExpr"),
              value: TRIGGER_MODE.CRON,
            },
          ]}
          value={useCronMode ? TRIGGER_MODE.CRON : TRIGGER_MODE.REPEAT}
          onChange={(value) => setUseCronMode(value === TRIGGER_MODE.CRON)}
        />
      </Form.Item>

      {useCronMode ? (
        <Form.Item
          label={`${translate("schedule.cronExpr")}:`}
          name="cronExpr"
          rules={[
            { required: true, message: translate("form.requiredField") },
            {
              validator: (_, value) => {
                if (!value) {
                  return Promise.resolve();
                }
                try {
                  cronstrue.toString(value);
                  return Promise.resolve();
                } catch {
                  return Promise.reject(translate("schedule.invalidCron"));
                }
              },
            },
          ]}
        >
          <Input
            placeholder="* * * * *"
            className="custom-input"
            size="large"
          />
        </Form.Item>
      ) : (
        <Fragment>
          <Form.Item
            label={`${translate("schedule.repeatMode")}:`}
            name="repeat"
            rules={[
              { required: true, message: translate("form.requiredField") },
            ]}
          >
            <Select
              placeholder={translate("schedule.repeatModePlaceholder")}
              size="large"
              className="custom-select"
              onChange={onChangeRepeatMode}
            >
              <Option key={SCHEDULE_REPEAT.NO_REPEAT}>
                {translate("schedule.noRepeat")}
              </Option>
              <Option key={SCHEDULE_REPEAT.EVERY_DAY}>
                {translate("schedule.everyDay")}
              </Option>
              <Option key={SCHEDULE_REPEAT.ODD_DAY}>
                {translate("schedule.oddDay")}
              </Option>
              <Option key={SCHEDULE_REPEAT.EVEN_DAY}>
                {translate("schedule.evenDay")}
              </Option>
            </Select>
          </Form.Item>

          <Form.Item
            label={`${translate("schedule.startTime")}:`}
            name="pickerTime"
            rules={[
              { required: true, message: translate("form.requiredField") },
            ]}
          >
            {repeatMode === SCHEDULE_REPEAT.NO_REPEAT ? (
              <DatePicker
                showTime={{ format: "HH:mm" }}
                format="YYYY-MM-DD HH:mm"
                disabledDate={disablePastDate}
                placeholder={translate("schedule.startDateTimePlaceholder")}
                className="custom-date-picker"
                size="large"
                style={{ width: "100%" }}
              />
            ) : (
              <DatePicker
                picker="time"
                placeholder={translate("schedule.startTimePlaceholder")}
                className="custom-date-picker"
                size="large"
                style={{ width: "100%" }}
                format="HH:mm"
              />
            )}
          </Form.Item>

          {repeatMode !== SCHEDULE_REPEAT.NO_REPEAT && (
            <Form.Item
              label={`${translate("schedule.repeatPerDay")}:`}
              name="repeatPerDay"
              rules={[
                { required: true, message: translate("form.requiredField") },
              ]}
            >
              <Select
                size="large"
                className="custom-select"
                onChange={onChangeRepeatPerDay}
              >
                <Option key={SCHEDULE_REPEAT_PER_DAY.ONCE_PER_DAY}>
                  {translate("schedule.oncePerDay")}
                </Option>
                <Option key={SCHEDULE_REPEAT_PER_DAY.MANY_TIME_PER_DAY}>
                  {translate("schedule.manyTimesPerDay")}
                </Option>
              </Select>
            </Form.Item>
          )}

          {repeatMode !== SCHEDULE_REPEAT.NO_REPEAT &&
            repeatPerDay === SCHEDULE_REPEAT_PER_DAY.MANY_TIME_PER_DAY && (
              <Form.Item
                label={`${translate("schedule.durationBetweenRun")}:`}
                name="durationBetweenRun"
                rules={[
                  { required: true, message: translate("form.requiredField") },
                ]}
              >
                <InputNumber
                  placeholder={translate(
                    "schedule.durationBetweenRunPlaceholder",
                  )}
                  className="custom-input"
                  size="large"
                  min={0}
                  style={{ width: "100%" }}
                />
              </Form.Item>
            )}
        </Fragment>
      )}

      {useCronMode && cronPreview && <CronPreview>{cronPreview}</CronPreview>}

      <SwitchRow
        name="isActive"
        title={translate("active")}
        description={translate("schedule.activeDescription")}
      />
    </SectionCard>
  );
};

export default TriggerForm;
