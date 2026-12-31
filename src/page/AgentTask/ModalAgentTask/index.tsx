import { useEffect, useMemo, useRef } from "react";
import { connect } from "react-redux";
import _ from "lodash";
import dayjs from "dayjs";
import {
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Row,
  Col,
  DatePicker,
} from "antd";
import {
  IAgentTask,
  IAgentProfile,
  AgentTaskPriority,
  AgentTaskStatus,
  LLMProvider,
} from "@/electron/type";
import { useCreateAgentTask, useUpdateAgentTask } from "@/hook/agentTask";
import { useGetListAgentProfile } from "@/hook/agentProfile";
import { useTranslation } from "@/hook/useTranslation";
import {
  DEFAULT_TASK_TIMEOUT_MINUTES,
  TASK_PRIORITY_OPTIONS,
} from "@/config/agentTask";
import { LLM_PROVIDERS } from "@/config/llmProviders";
import { RootState } from "@/redux/store";
import SectionCard from "@/component/SectionCard";
import { FieldRow } from "@/component/ModalCampaign/style";
import { TaskResult } from "./TaskResult";
import { TaskExecutionLog } from "./TaskExecutionLog";
import { TaskHistory } from "./TaskHistory";
import { useTaskLog } from "./useTaskLog";
import {
  TaskExecutionWrapper,
  OptionWrapper,
  AgentSelectWrapper,
} from "./style";

interface ModalAgentTaskProps {
  open: boolean;
  editingTask: IAgentTask | null;
  taskUpdate: ReturnType<typeof useUpdateAgentTask>;
  onClose: () => void;
  listAgentProfile?: IAgentProfile[];
}

const ModalAgentTaskBase = (props: ModalAgentTaskProps) => {
  const {
    open,
    editingTask,
    taskUpdate,
    onClose,
    listAgentProfile = [],
  } = props;
  const { translate } = useTranslation();
  const { getListAgentProfile } = useGetListAgentProfile();

  const [form] = Form.useForm();
  const {
    createAgentTask,
    loading: createLoading,
    isSuccess: createSuccess,
  } = useCreateAgentTask();
  const {
    updateAgentTask,
    loading: updateLoading,
    isSuccess: updateSuccess,
  } = taskUpdate;
  const { logs, isLogLoading } = useTaskLog(open, editingTask);

  useEffect(() => {
    if (open) {
      getListAgentProfile({ page: 1, pageSize: 100, searchText: "" });
    }
  }, [open]);

  const agentOptions = useMemo(() => {
    const profiles = [...listAgentProfile];

    if (
      editingTask?.assignedAgent != null &&
      !profiles.some((profile) => profile.id === editingTask.assignedAgentId)
    ) {
      profiles.push(editingTask.assignedAgent);
    }

    return profiles.map((agent) => ({
      label: agent.name || "",
      value: agent.id!,
      description: agent.description || "",
      llmProvider: agent.llmProvider || LLMProvider.CLAUDE,
    }));
  }, [listAgentProfile, editingTask]);

  const changedFieldRef = useRef(new Set<string>());
  const isRunning = editingTask?.status === AgentTaskStatus.IN_PROGRESS;
  const isChangedByUser = (field: string): boolean =>
    changedFieldRef.current.has(field) &&
    !(isRunning && field === "assignedAgentId");

  const canEditDueDate =
    !editingTask ||
    editingTask.status === AgentTaskStatus.INIT ||
    editingTask.status === AgentTaskStatus.PAUSED;

  const hasOutput =
    Boolean(editingTask) &&
    ((editingTask?.status === AgentTaskStatus.DONE &&
      editingTask?.result != null) ||
      (editingTask?.status !== AgentTaskStatus.DONE &&
        Boolean(editingTask?.errorMessage)));

  const showRightPanel =
    Boolean(editingTask) &&
    (hasOutput || Boolean(editingTask?.startedAt) || logs.length > 0);

  useEffect(() => {
    changedFieldRef.current.clear();
  }, [open, editingTask?.id]);

  useEffect(() => {
    const defaultDueAt = editingTask ? undefined : dayjs().add(1, "day");
    const newValues = {
      title: editingTask?.title,
      description: editingTask?.description || "",
      priority: editingTask?.priority || AgentTaskPriority.MEDIUM,
      assignedAgentId: editingTask?.assignedAgentId || undefined,
      dueAt: editingTask?.dueAt ? dayjs(editingTask?.dueAt) : defaultDueAt,
      timeout: editingTask?.timeout || DEFAULT_TASK_TIMEOUT_MINUTES,
    };
    form.setFieldsValue(
      _.omitBy(newValues, (_value, field) => isChangedByUser(field)),
    );
  }, [open, editingTask]);

  useEffect(() => {
    if (open && (createSuccess || updateSuccess)) {
      onClose();
    }
  }, [createSuccess, updateSuccess]);

  const onSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        ...values,
        title: (values.title || "").trim(),
        dueAt: values.dueAt ? values.dueAt.valueOf() : undefined,
      };
      if (editingTask) {
        const data = {
          ...payload,
          assignedAgentId: payload.assignedAgentId || null,
          dueAt: payload.dueAt || null,
        };
        updateAgentTask(
          editingTask.id!,
          _.pickBy(data, (_value, field) => isChangedByUser(field)),
        );
      } else {
        createAgentTask(payload);
      }
    } catch {}
  };

  return (
    <Modal
      title={
        editingTask
          ? translate("agentTaskEditModalTitle")
          : translate("agentTaskCreateModalTitle")
      }
      open={open}
      onCancel={onClose}
      mask={{ closable: false }}
      onOk={onSubmit}
      okText={
        editingTask ? translate("button.update") : translate("button.createNew")
      }
      cancelText={translate("cancel")}
      confirmLoading={createLoading || updateLoading}
      destroyOnHidden
      width={showRightPanel ? 1200 : 520}
      style={{ top: "7rem" }}
    >
      <Row
        gutter={24}
        align="stretch"
        wrap={false}
        style={{ marginTop: "2rem" }}
      >
        <Col flex="auto" style={{ minWidth: 0 }}>
          <Form
            form={form}
            layout="vertical"
            onValuesChange={(values) => {
              _.keys(values).forEach((field) =>
                changedFieldRef.current.add(field),
              );
            }}
          >
            <Form.Item
              name="title"
              label={`${translate("agentTaskTitleLabel")}:`}
              rules={[
                {
                  required: true,
                  validator: (_rule, value) => {
                    if (!value || !value.trim()) {
                      return Promise.reject(translate("form.requiredField"));
                    }
                    return Promise.resolve();
                  },
                },
              ]}
            >
              <Input
                placeholder={translate("agentTaskTitlePlaceholder")}
                className="custom-input"
                size="large"
              />
            </Form.Item>

            <Form.Item
              name="description"
              label={`${translate("agentTaskDescriptionLabel")}:`}
            >
              <Input.TextArea
                placeholder={translate("agentTaskDescriptionPlaceholder")}
                rows={5}
                className="custom-input"
                size="large"
              />
            </Form.Item>

            <SectionCard
              title={translate("agentTask.howItRuns")}
              description={translate("agentTask.howItRunsDescription")}
            >
              <FieldRow $totalColumn={2}>
                <AgentSelectWrapper>
                  <Form.Item
                    name="assignedAgentId"
                    label={`${translate("agentTaskAssignedAgentLabel")}:`}
                  >
                    <Select
                      options={agentOptions}
                      allowClear
                      disabled={isRunning}
                      placeholder={translate(
                        "agentTaskAssignedAgentPlaceholder",
                      )}
                      className="custom-select"
                      size="large"
                      labelRender={(item) => {
                        const selected = agentOptions.find(
                          (option) => option.value === item.value,
                        );
                        const provider = LLM_PROVIDERS.find(
                          (provider) => provider.key === selected?.llmProvider,
                        );

                        return (
                          <div className="selected-label">
                            {provider?.icon && (
                              <img
                                src={provider.icon}
                                alt={provider.label}
                                className="selected-logo"
                              />
                            )}
                            <span className="selected-name">{item.label}</span>
                          </div>
                        );
                      }}
                      optionRender={(option) => {
                        const provider = LLM_PROVIDERS.find(
                          (provider) =>
                            provider.key === option.data.llmProvider,
                        );
                        return (
                          <OptionWrapper>
                            <div className="provider-col">
                              {provider?.icon && (
                                <img
                                  src={provider.icon}
                                  alt={provider.label}
                                  className="provider-logo"
                                />
                              )}
                            </div>
                            <div className="info-col">
                              <div className="name">{option.data.label}</div>
                              {option.data.description && (
                                <div className="description">
                                  {option.data.description}
                                </div>
                              )}
                            </div>
                          </OptionWrapper>
                        );
                      }}
                    />
                  </Form.Item>
                </AgentSelectWrapper>

                <Form.Item
                  name="priority"
                  label={`${translate("agentTaskPriorityLabel")}:`}
                >
                  <Select
                    options={TASK_PRIORITY_OPTIONS}
                    className="custom-select"
                    size="large"
                  />
                </Form.Item>

                <Form.Item
                  name="timeout"
                  label={`${translate("agentTaskTimeoutLabel")}:`}
                >
                  <InputNumber
                    placeholder={translate("agentTaskTimeoutPlaceholder")}
                    className="custom-input"
                    size="large"
                    min={1}
                    max={9999}
                    style={{ width: "100%" }}
                  />
                </Form.Item>

                <Form.Item
                  name="dueAt"
                  style={{ gridColumn: "1 / -1" }}
                  label={`${translate("agentTaskDueAtLabel")}:`}
                  tooltip={translate("agentTask.dueAtTooltip")}
                >
                  <DatePicker
                    showTime={{ format: "HH:mm" }}
                    format="YYYY-MM-DD HH:mm"
                    allowClear={canEditDueDate}
                    disabled={!canEditDueDate}
                    placeholder={translate("agentTaskDueAtPlaceholder")}
                    className="custom-date-picker"
                    size="large"
                    style={{ width: "100%" }}
                  />
                </Form.Item>
              </FieldRow>
            </SectionCard>
          </Form>
        </Col>

        {showRightPanel && editingTask && (
          <Col span={13}>
            <TaskExecutionWrapper>
              <TaskResult task={editingTask} />
              <TaskExecutionLog
                task={editingTask}
                logs={logs}
                loading={isLogLoading}
              />
              <TaskHistory task={editingTask} />
            </TaskExecutionWrapper>
          </Col>
        )}
      </Row>
    </Modal>
  );
};

export const ModalAgentTask = connect((state: RootState) => ({
  listAgentProfile: state?.AgentProfile?.listAgentProfile,
}))(ModalAgentTaskBase);
