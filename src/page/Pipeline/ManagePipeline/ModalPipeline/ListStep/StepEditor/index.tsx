import { Fragment, useEffect, useState } from "react";
import {
  Select,
  Form,
  Tooltip,
  Tabs,
  InputNumber,
  Input,
  Segmented,
} from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useTranslation, useGetListWorkflow } from "@/hook";
import { useGetListAgentProfile } from "@/hook/agentProfile";
import {
  IAgentProfile,
  IWorkflow,
  IPipelineStep,
  LLMProvider,
  StepType,
  StepConditionType,
  PipelineOnStepFailure,
} from "@/electron/type";
import { TrashBoldIcon, PlusIcon } from "@/component/Icon";
import HandoffToNextToggle from "@/page/Schedule/ManageSchedule/HandoffToNextToggle";
import StepConditionSelect from "@/page/Schedule/ManageSchedule/StepConditionSelect";
import OnStepFailureSelect from "@/page/Schedule/ManageSchedule/OnStepFailureSelect";
import { LlmProviderPicker } from "@/component";
import { PasswordInput } from "@/component/Input";
import { EMPTY_STRING } from "@/config/constant";
import { Wrapper, OptionWrapper } from "./style";

const { Option } = Select;

type IProps = {
  listWorkflow: IWorkflow[];
  listAgentProfile: IAgentProfile[];
  job: IPipelineStep;
  onChangeStep: (job: IPipelineStep, index: number) => void;
  onAddStep: (afterIndex?: number) => void;
  onRemoveStep: (index: number) => void;
  index: number;
  isLastStep: boolean;
  isModalOpen: boolean;
};

const VIEW_MODE = {
  DETAIL: "DETAIL",
  SETTING: "SETTING",
};

const StepEditor = (props: IProps) => {
  const {
    listWorkflow,
    listAgentProfile,
    job,
    onChangeStep,
    onAddStep,
    onRemoveStep,
    index,
    isLastStep,
    isModalOpen,
  } = props;

  const [viewMode, setViewMode] = useState(VIEW_MODE.DETAIL);
  const [initialized, setInitialized] = useState(false);
  const [previousStep, setPreviousStep] = useState<IPipelineStep | null>(null);

  const [form] = Form.useForm();
  const { translate } = useTranslation();
  const { getListAgentProfile } = useGetListAgentProfile();
  const { getListWorkflow } = useGetListWorkflow();

  useEffect(() => {
    getListAgentProfile({ page: 1, pageSize: 999 });
    getListWorkflow({ page: 1, pageSize: 999 });
  }, []);

  const jobType = job.type || StepType.WORKFLOW;
  const isEnabled = job.isEnabled !== false;

  useEffect(() => {
    if (
      previousStep?.workflowId !== job?.workflowId ||
      previousStep?.timeout !== job?.timeout ||
      previousStep?.hasEncryptKey !== job?.hasEncryptKey ||
      previousStep?.prompt !== job?.prompt ||
      previousStep?.agentProfileId !== job?.agentProfileId
    ) {
      form.setFieldsValue({
        workflowId: job?.workflowId,
        timeout: job?.timeout || 0,
        prompt: job?.prompt || "",
        agentProfileId: job?.agentProfileId || undefined,
      });
    }

    if (!initialized) {
      setInitialized(true);
    }

    setPreviousStep(job);
  }, [job, previousStep, initialized]);

  useEffect(() => {
    if (!isModalOpen) {
      setInitialized(false);
    }
  }, [isModalOpen]);

  const onChangeStepType = (type: string) => {
    if (type === StepType.AGENT) {
      onChangeStep(
        {
          ...job,
          type: StepType.AGENT,
          workflowId: null,
          llmProvider: job.llmProvider || LLMProvider.CLAUDE,
        },
        index,
      );
    } else {
      let conditionType = job.conditionType;
      if (conditionType === StepConditionType.LLM) {
        conditionType = StepConditionType.NONE;
      }
      onChangeStep(
        {
          ...job,
          type: StepType.WORKFLOW,
          conditionType,
          prompt: undefined,
          llmProvider: undefined,
          agentProfileId: null,
        },
        index,
      );
    }
  };

  const onChangeWorkflow = (value: number) => {
    onChangeStep({ ...job, workflowId: value }, index);
  };

  const onChangeEncryptKey = (value: string) => {
    onChangeStep({ ...job, encryptKey: value }, index);
    form.setFieldsValue({ encryptKey: value });
  };

  const onChangeTimeout = (value: number | null) => {
    onChangeStep({ ...job, timeout: value || 0 }, index);
  };

  const onChangePrompt = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChangeStep({ ...job, prompt: e.target.value }, index);
  };

  const onChangeProvider = (providerKey: string) => {
    onChangeStep({ ...job, llmProvider: providerKey }, index);
  };

  const onChangeAgentProfile = (value: number | undefined) => {
    onChangeStep({ ...job, agentProfileId: value || null }, index);
  };

  const onChangeCondition = (conditionType: StepConditionType) => {
    onChangeStep({ ...job, conditionType }, index);
  };

  const onChangeHandoffToNext = (checked: boolean) => {
    onChangeStep({ ...job, handoffToNext: checked }, index);
  };

  const onChangeOnStepFailure = (onStepFailure: PipelineOnStepFailure) => {
    onChangeStep({ ...job, onStepFailure }, index);
  };

  const onChangeEnabled = (checked: boolean) => {
    onChangeStep({ ...job, isEnabled: checked }, index);
  };

  const onChangeViewMode = (key: string) => {
    setViewMode(key);
  };

  const currentProvider = job.llmProvider || LLMProvider.CLAUDE;

  const renderStepFlowSettings = () => {
    return (
      <Fragment>
        <OnStepFailureSelect
          value={job.onStepFailure}
          onChange={onChangeOnStepFailure}
        />

        {index > 0 && (
          <StepConditionSelect
            value={job.conditionType}
            onChange={onChangeCondition}
          />
        )}

        {/* an agent has no profiles to pass on, the ones of the workflow before it go on by themselves */}
        {!isLastStep && jobType === StepType.WORKFLOW && (
          <HandoffToNextToggle
            checked={Boolean(job.handoffToNext)}
            onChange={onChangeHandoffToNext}
          />
        )}
      </Fragment>
    );
  };

  return (
    <Wrapper className={isEnabled ? "" : "disabled"}>
      <Segmented
        size="small"
        options={[
          {
            label: translate("schedule.typeWorkflow"),
            value: StepType.WORKFLOW,
          },
          { label: translate("schedule.typeAgent"), value: StepType.AGENT },
        ]}
        value={jobType}
        onChange={(jobType) => onChangeStepType(jobType as string)}
        style={{ marginBottom: "1rem" }}
      />

      {jobType === StepType.WORKFLOW ? (
        <Fragment>
          <Tabs
            onChange={onChangeViewMode}
            size="small"
            items={[
              {
                label: translate("schedule.detail"),
                key: VIEW_MODE.DETAIL,
              },
              {
                label: translate("schedule.setting"),
                key: VIEW_MODE.SETTING,
              },
            ]}
            activeKey={viewMode}
          />

          <Form layout="vertical" form={form}>
            {viewMode === VIEW_MODE.DETAIL ? (
              <Form.Item
                label={`${translate("sidebar.workflow")}:`}
                name="workflowId"
                rules={[
                  {
                    required: true,
                    message: translate("form.requiredField"),
                  },
                ]}
              >
                <Select
                  size="large"
                  className="custom-select"
                  placeholder={translate("campaign.selectWorkflow")}
                  value={job?.workflowId}
                  onChange={onChangeWorkflow}
                  optionLabelProp="label"
                  showSearch
                  filterOption={(input, option) =>
                    (option?.label as string)
                      ?.toLowerCase()
                      .includes(input.toLowerCase())
                  }
                >
                  {listWorkflow?.map((workflow: IWorkflow) => (
                    <Option
                      key={workflow?.id}
                      value={workflow?.id}
                      label={workflow?.name}
                    >
                      <OptionWrapper>
                        <div className="name">
                          {workflow?.name || EMPTY_STRING}
                        </div>
                        <div className="description">
                          {workflow?.note || EMPTY_STRING}
                        </div>
                      </OptionWrapper>
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            ) : (
              <Fragment>
                <Form.Item
                  label={`${translate("schedule.timeout")}:`}
                  name="timeout"
                >
                  <InputNumber
                    placeholder={translate("schedule.timeoutPlaceholder")}
                    className="custom-input"
                    size="large"
                    style={{ width: "100%" }}
                    min={1}
                    value={job?.timeout}
                    onChange={onChangeTimeout}
                  />
                </Form.Item>

                <Form.Item
                  label={`${translate("wallet.encryptKey")}:`}
                  name="encryptKey"
                  className="input-password-wrapper"
                >
                  <PasswordInput
                    name="encryptKey"
                    placeholder={translate("wallet.encryptKey")}
                    onChange={onChangeEncryptKey}
                    extendClass={`pipeline-step-encryptKey-${index}`}
                    initialValue={job?.hasEncryptKey ? "•" : ""}
                    shouldHideValue={true}
                  />
                </Form.Item>

                {renderStepFlowSettings()}
              </Fragment>
            )}
          </Form>
        </Fragment>
      ) : (
        <Form layout="vertical" form={form}>
          <Form.Item
            label={`${translate("schedule.agentPrompt")}:`}
            name="prompt"
            rules={[
              { required: true, message: translate("form.requiredField") },
            ]}
          >
            <Input.TextArea
              rows={4}
              placeholder={translate("schedule.agentPrompt")}
              onChange={onChangePrompt}
              className="custom-input"
            />
          </Form.Item>

          <Form.Item
            label={`${translate("schedule.agentProfile")}:`}
            name="agentProfileId"
          >
            <Select
              size="large"
              className="custom-select"
              allowClear
              placeholder={translate("schedule.agentProfileDefault")}
              value={job?.agentProfileId || undefined}
              onChange={onChangeAgentProfile}
              options={listAgentProfile?.map((agentProfile) => ({
                label: agentProfile.name,
                value: agentProfile.id,
              }))}
            />
          </Form.Item>

          {!job.agentProfileId && (
            <Form.Item label={`${translate("schedule.llmProvider")}:`}>
              <LlmProviderPicker
                value={currentProvider}
                onChange={onChangeProvider}
              />
            </Form.Item>
          )}

          {renderStepFlowSettings()}
        </Form>
      )}

      <div className="tool">
        <Tooltip title={translate("pipeline.insertStepBelow")}>
          <div className="insert" onClick={() => onAddStep(index)}>
            <PlusIcon />
          </div>
        </Tooltip>

        {index > 0 ? (
          <Tooltip title={translate("remove")}>
            <div
              className="delete icon-motion"
              onClick={() => onRemoveStep(index)}
            >
              <TrashBoldIcon />
            </div>
          </Tooltip>
        ) : null}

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

export default connect(
  (state: RootState) => ({
    listWorkflow: state?.Workflow?.listWorkflow,
    listAgentProfile: state?.AgentProfile?.listAgentProfile || [],
    isModalOpen: state?.Pipeline?.isModalOpen,
  }),
  {},
)(StepEditor);
