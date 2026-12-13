import { Fragment, useState, useEffect } from "react";
import {
  Form,
  Input,
  DatePicker,
  Select,
  FormInstance,
  Switch,
  Segmented,
  InputNumber,
} from "antd";
import { connect } from "react-redux";
import dayjs, { Dayjs } from "dayjs";
import cronstrue from "cronstrue";
import { useTranslation } from "@/hook";
import { SCHEDULE_REPEAT, SCHEDULE_REPEAT_PER_DAY } from "@/electron/constant";
import { RootState } from "@/redux/store";
import { actSetModalOpen } from "@/redux/schedule";
import { Wrapper } from "./style";

const { TextArea } = Input;

interface IProps {
  form: FormInstance;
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

const InfoForm = (props: IProps) => {
  const {
    form,
    repeatPerDay,
    setRepeatPerDay,
    repeatMode,
    setRepeatMode,
    useCronMode,
    setUseCronMode,
  } = props;
  const { translate } = useTranslation();
  const [cronPreview, setCronPreview] = useState("");

  const onChangeCronExpr = (value: string) => {
    try {
      setCronPreview(cronstrue.toString(value));
    } catch {
      setCronPreview("");
    }
  };

  useEffect(() => {
    const currentCron = form.getFieldValue("cronExpr");
    if (currentCron) {
      onChangeCronExpr(currentCron);
    }
  }, []);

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
    <Wrapper>
      <Form layout="vertical" form={form}>
        <Form.Item
          label={`${translate("name")}:`}
          name="name"
          rules={[
            {
              required: true,
              message: translate("form.requiredField"),
            },
          ]}
        >
          <Input
            placeholder={translate("schedule.namePlaceholder")}
            className="custom-input"
            size="large"
          />
        </Form.Item>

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
              onChange={(e) => onChangeCronExpr(e.target.value)}
            />
          </Form.Item>
        ) : (
          <Fragment>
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

            {repeatPerDay === SCHEDULE_REPEAT_PER_DAY.MANY_TIME_PER_DAY && (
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

        {useCronMode && cronPreview && (
          <div className="cron-preview">{cronPreview}</div>
        )}

        <Form.Item label={`${translate("describe")}:`} name="note">
          <TextArea
            placeholder={translate("enterDescribe")}
            rows={3}
            className="custom-input"
          />
        </Form.Item>

        <Form.Item label="Active?" valuePropName="checked" name="isActive">
          <Switch
            checkedChildren="On"
            unCheckedChildren="Off"
            style={{ marginTop: "-1rem" }}
          />
        </Form.Item>
      </Form>
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    selectedSchedule: state?.Schedule?.selectedSchedule,
    isModalOpen: state?.Schedule?.isModalOpen,
  }),
  { actSetModalOpen },
)(InfoForm);
