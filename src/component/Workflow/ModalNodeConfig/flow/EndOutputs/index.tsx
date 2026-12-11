import { Fragment, useEffect } from "react";
import { Button, Form, Input, Row, Select, Tag, Tooltip } from "antd";
import { useTranslation } from "@/hook";
import { MinusCircleIcon, PlusIcon } from "@/component/Icon";
import { FormLabelWrapper } from "@/component/Workflow/ModalNodeConfig/common/sharedStyle";
import {
  INodeConfig,
  IWorkflowOutputConfig,
  WorkflowOutputMode,
} from "@/electron/type";
import WorkflowVariable from "@/component/Workflow/WorkflowVariable";
import { Wrapper } from "./style";

type IProps = {
  onCloseModal: () => any;
  onSaveNodeConfig: (config: INodeConfig) => void;
  config?: { outputs?: IWorkflowOutputConfig[] };
  isModalOpen: boolean;
};

const normalizeOutputName = (name: string): string => {
  return (name || "").toUpperCase().replace(/[^A-Z0-9_]/g, "_");
};

const createEmptyOutput = (): IWorkflowOutputConfig => ({
  name: "",
  value: "",
  mode: WorkflowOutputMode.ONE_VALUE,
});

const EndOutputs = (props: IProps) => {
  const { translate } = useTranslation();
  const { onCloseModal, onSaveNodeConfig, config, isModalOpen } = props;
  const [form] = Form.useForm();
  const listOutput: IWorkflowOutputConfig[] | undefined = Form.useWatch(
    "outputs",
    form,
  );

  useEffect(() => {
    form.setFieldsValue({
      outputs: config?.outputs?.length ? config.outputs : [createEmptyOutput()],
    });
  }, [isModalOpen, config, form]);

  const modeOptions = [
    {
      value: WorkflowOutputMode.ONE_VALUE,
      label: translate("workflow.outputModeOneValue"),
    },
    {
      value: WorkflowOutputMode.PER_PROFILE,
      label: translate("workflow.outputModePerProfile"),
    },
    {
      value: WorkflowOutputMode.ALL_TEXT,
      label: translate("workflow.outputModeAllText"),
    },
  ];

  const onSubmit = async () => {
    try {
      const filledOutputs = (form.getFieldValue("outputs") || []).filter(
        (output: IWorkflowOutputConfig) => output?.name || output?.value,
      );
      form.setFieldValue("outputs", filledOutputs);
      const { outputs } = await form.validateFields();
      const listOutput: IWorkflowOutputConfig[] = (outputs || []).map(
        (output: IWorkflowOutputConfig) => ({
          name: normalizeOutputName(output.name),
          value: output.value || "",
          mode: output.mode || WorkflowOutputMode.ONE_VALUE,
        }),
      );
      onSaveNodeConfig({ outputs: listOutput } as unknown as INodeConfig);
      onCloseModal();
    } catch {}
  };

  return (
    <Wrapper>
      <div className="hint">{translate("workflow.outputsHint")}</div>

      <Form layout="vertical" form={form}>
        <Form.List name="outputs">
          {(fields, { add, remove }) => (
            <Fragment>
              {fields.map((field) => (
                <div className="output-card" key={field.key}>
                  <div className="card-title">
                    <Tag color="orange">
                      {`${translate("workflow.output")} ${field.name + 1}`}
                    </Tag>

                    <Tooltip title={translate("remove")}>
                      <div
                        className="remove-icon"
                        onClick={() => remove(field.name)}
                      >
                        <MinusCircleIcon />
                      </div>
                    </Tooltip>
                  </div>

                  <Form.Item
                    label={`${translate("workflow.outputName")}:`}
                    name={[field.name, "name"]}
                    normalize={normalizeOutputName}
                    rules={[
                      {
                        required: true,
                        message: translate("form.requiredField"),
                      },
                      {
                        validator: async (_rule, name) => {
                          const duplicated =
                            (listOutput || []).filter(
                              (output: IWorkflowOutputConfig) =>
                                output?.name === name,
                            ).length > 1;

                          if (duplicated) {
                            throw new Error(
                              translate("workflow.outputDuplicateName"),
                            );
                          }
                        },
                      },
                    ]}
                  >
                    <Input
                      className="custom-input"
                      size="large"
                      placeholder={translate("workflow.outputNamePlaceholder")}
                    />
                  </Form.Item>

                  <Form.Item
                    label={
                      <FormLabelWrapper>
                        <span className="text">{`${translate("workflow.outputValue")}:`}</span>
                        <WorkflowVariable
                          form={form}
                          fieldName={["outputs", field.name, "value"]}
                        />
                      </FormLabelWrapper>
                    }
                    name={[field.name, "value"]}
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
                      placeholder={translate("workflow.outputValuePlaceholder")}
                    />
                  </Form.Item>

                  <Form.Item
                    label={`${translate("workflow.outputMode")}:`}
                    name={[field.name, "mode"]}
                  >
                    <Select
                      className="custom-select"
                      size="large"
                      options={modeOptions}
                      showSearch={false}
                    />
                  </Form.Item>
                </div>
              ))}

              <div className="add">
                <Tooltip title={translate("add")}>
                  <div
                    className="icon"
                    onClick={() => add(createEmptyOutput())}
                  >
                    <PlusIcon />
                  </div>
                </Tooltip>
              </div>
            </Fragment>
          )}
        </Form.List>
      </Form>

      <Row justify="end">
        <Button
          onClick={onCloseModal}
          style={{ marginRight: "var(--margin-right)" }}
        >
          {translate("cancel")}
        </Button>
        <Button onClick={onSubmit} type="primary">
          {translate("button.update")}
        </Button>
      </Row>
    </Wrapper>
  );
};

export default EndOutputs;
