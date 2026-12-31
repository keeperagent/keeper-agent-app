import { message, Tag, Tooltip } from "antd";
import copy from "copy-to-clipboard";
import { CopyIcon } from "@/component/Icon";
import { IWorkflowOutputView, WorkflowOutputMode } from "@/electron/type";
import { useTranslation } from "@/hook";
import { Wrapper } from "./style";

type IProps = {
  outputs: IWorkflowOutputView[];
};

const MAX_VALUE_PREVIEW = 5000;

const WorkflowOutputs = (props: IProps) => {
  const { translate } = useTranslation();
  const { outputs } = props;

  const modeLabel: { [mode: string]: string } = {
    [WorkflowOutputMode.ONE_VALUE]: translate("workflow.outputModeOneValue"),
    [WorkflowOutputMode.PER_PROFILE]: translate(
      "workflow.outputModePerProfile",
    ),
    [WorkflowOutputMode.ALL_TEXT]: translate("workflow.outputModeAllText"),
  };

  const preview = (text: string) => {
    return text.length > MAX_VALUE_PREVIEW
      ? `${text.slice(0, MAX_VALUE_PREVIEW)}...`
      : text;
  };

  const onCopy = (value: string) => {
    copy(value);
    message.success(translate("copied"));
  };

  if (outputs.length === 0) {
    return (
      <Wrapper>
        <div className="empty">{translate("workflow.noOutputYet")}</div>
      </Wrapper>
    );
  }

  return (
    <Wrapper>
      {outputs.map((output: IWorkflowOutputView) => (
        <div className="output" key={output.name}>
          <div className="output-header">
            <Tag color="blue">{output.name}</Tag>
            <Tag>{modeLabel[output.mode]}</Tag>

            <Tooltip title={translate("copy")}>
              <div
                className="copy-icon icon-motion"
                onClick={() => onCopy(output.value)}
              >
                <CopyIcon />
              </div>
            </Tooltip>
          </div>

          <div className="value">{preview(output.value)}</div>
        </div>
      ))}
    </Wrapper>
  );
};

export default WorkflowOutputs;
