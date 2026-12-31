import { Select, Tooltip, Segmented, Form } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import {
  IScheduleStep,
  IWorkflow,
  IPipeline,
  ICampaign,
  ScheduleStepTargetType,
} from "@/electron/type";
import { TrashBoldIcon, PlusIcon } from "@/component/Icon";
import { EMPTY_STRING } from "@/config/constant";
import { Wrapper, OptionWrapper } from "./style";

const { Option } = Select;

type IProps = {
  listWorkflow: IWorkflow[];
  listPipeline: IPipeline[];
  listCampaign: ICampaign[];
  scheduleStep: IScheduleStep;
  onChangeStep: (scheduleStep: IScheduleStep, index: number) => void;
  onAddStep: (afterIndex?: number) => void;
  onRemoveStep: (index: number) => void;
  index: number;
  canRemove: boolean;
};

const StepEditor = (props: IProps) => {
  const {
    listWorkflow,
    listPipeline,
    listCampaign,
    scheduleStep,
    onChangeStep,
    onAddStep,
    onRemoveStep,
    index,
    canRemove,
  } = props;
  const { translate } = useTranslation();

  const targetType = scheduleStep.targetType || ScheduleStepTargetType.WORKFLOW;

  const onChangeTargetType = (type: string) => {
    onChangeStep(
      {
        ...scheduleStep,
        targetType: type as ScheduleStepTargetType,
        targetId: undefined,
      },
      index,
    );
  };

  const onChangeTarget = (value: number) => {
    onChangeStep({ ...scheduleStep, targetId: value }, index);
  };

  const onChangeCampaign = (value: number) => {
    onChangeStep({ ...scheduleStep, campaignId: value }, index);
  };

  const onChangeEnabled = (checked: boolean) => {
    onChangeStep({ ...scheduleStep, isEnabled: checked }, index);
  };

  const filterOption = (input: string, option: any) =>
    (option?.label as string)?.toLowerCase().includes(input.toLowerCase());

  const isEnabled = scheduleStep.isEnabled !== false;

  return (
    <Wrapper className={isEnabled ? "" : "disabled"}>
      <Segmented
        size="small"
        options={[
          {
            label: translate("schedule.typeWorkflow"),
            value: ScheduleStepTargetType.WORKFLOW,
          },
          {
            label: translate("pipeline.pipeline"),
            value: ScheduleStepTargetType.PIPELINE,
          },
        ]}
        value={targetType}
        onChange={(value) => onChangeTargetType(value as string)}
        style={{ marginBottom: "1rem" }}
      />

      <Form layout="vertical">
        {targetType === ScheduleStepTargetType.PIPELINE ? (
          <Form.Item label={`${translate("pipeline.pipeline")}:`} required>
            <Select
              size="large"
              className="custom-select"
              placeholder={translate("schedule.selectPipeline")}
              value={scheduleStep.targetId || undefined}
              onChange={onChangeTarget}
              optionLabelProp="label"
              showSearch
              filterOption={filterOption}
              style={{ width: "100%" }}
            >
              {listPipeline?.map((pipeline: IPipeline) => (
                <Option
                  key={pipeline?.id}
                  value={pipeline?.id}
                  label={pipeline?.name}
                >
                  <OptionWrapper>
                    <div className="name">{pipeline?.name || EMPTY_STRING}</div>
                    <div className="description">
                      {pipeline?.note || EMPTY_STRING}
                    </div>
                  </OptionWrapper>
                </Option>
              ))}
            </Select>
          </Form.Item>
        ) : (
          <Form.Item label={`${translate("sidebar.workflow")}:`} required>
            <Select
              size="large"
              className="custom-select"
              placeholder={translate("campaign.selectWorkflow")}
              value={scheduleStep.targetId || undefined}
              onChange={onChangeTarget}
              optionLabelProp="label"
              showSearch
              filterOption={filterOption}
              style={{ width: "100%" }}
            >
              {listWorkflow?.map((workflow: IWorkflow) => (
                <Option
                  key={workflow?.id}
                  value={workflow?.id}
                  label={workflow?.name}
                >
                  <OptionWrapper>
                    <div className="name">{workflow?.name || EMPTY_STRING}</div>
                    <div className="description">
                      {workflow?.note || EMPTY_STRING}
                    </div>
                  </OptionWrapper>
                </Option>
              ))}
            </Select>
          </Form.Item>
        )}

        <Form.Item
          label={`${translate("sidebar.campaign")}:`}
          required={targetType === ScheduleStepTargetType.WORKFLOW}
        >
          <Select
            size="large"
            className="custom-select"
            placeholder={translate("schedule.selectCampaign")}
            value={scheduleStep.campaignId || undefined}
            onChange={onChangeCampaign}
            allowClear={targetType === ScheduleStepTargetType.PIPELINE}
            optionLabelProp="label"
            showSearch
            filterOption={filterOption}
            style={{ width: "100%" }}
          >
            {listCampaign?.map((campaign: ICampaign) => (
              <Option
                key={campaign?.id}
                value={campaign?.id}
                label={campaign?.name}
              >
                <OptionWrapper>
                  <div className="name">{campaign?.name || EMPTY_STRING}</div>
                  <div className="description">
                    {campaign?.note || EMPTY_STRING}
                  </div>
                </OptionWrapper>
              </Option>
            ))}
          </Select>
        </Form.Item>
      </Form>

      <div className="tool">
        <Tooltip title={translate("pipeline.insertStepBelow")}>
          <div className="insert" onClick={() => onAddStep(index)}>
            <PlusIcon />
          </div>
        </Tooltip>

        {canRemove && (
          <Tooltip title={translate("remove")}>
            <div
              className="delete icon-motion"
              onClick={() => onRemoveStep(index)}
            >
              <TrashBoldIcon />
            </div>
          </Tooltip>
        )}

        <div className="order">
          <span>{index + 1}</span>
        </div>

        <Tooltip title={translate("pipeline.enableStep")}>
          <div
            className={`enabled-toggle${isEnabled ? " on" : ""}`}
            onClick={() => onChangeEnabled(!isEnabled)}
          >
            {isEnabled && (
              <svg viewBox="0 0 24 24" fill="none">
                <path
                  d="M5 13l4 4L19 7"
                  stroke="#fff"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
        </Tooltip>
      </div>
    </Wrapper>
  );
};

export default connect((state: RootState) => ({
  listWorkflow: state?.Workflow?.listWorkflow || [],
  listPipeline: state?.Pipeline?.listPipeline || [],
  listCampaign: state?.Campaign?.listCampaign || [],
}))(StepEditor);
