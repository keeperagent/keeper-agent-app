import { Ref, useRef, useState } from "react";
import { Form, Input, Popover, Select, Tooltip } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import type { Node } from "@xyflow/react";
import { ArrowUpIcon, BookIcon, CloseIcon, ReloadIcon } from "@/component/Icon";
import { StopButton } from "@/component/Button";
import { useTranslation } from "@/hook";
import type { DropdownOption } from "@/component/WorkflowAgent/useReferenceWorkflows";
import { ComposerWrapper, ReferencePickerWrapper } from "./style";

const MAX_CHIPS = 3;

type References = { workflowIds: number[]; groupIds: number[] };
type ReferenceChip = {
  key: string;
  label: string;
  onRemove: () => void;
};

type IProps = {
  textAreaRef: Ref<TextAreaRef>;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  placeholder: string;
  sendLabel: string;
  canType: boolean;
  canSend: boolean;
  isRunning: boolean;
  canReset: boolean;
  onReset: () => void;
  selectedNodes: Node[];
  onDeselectNode: (nodeId: string) => void;
  referenceWorkflowIds: number[];
  referenceGroupIds: number[];
  workflowOptions: DropdownOption[];
  groupOptions: DropdownOption[];
  canPickReferences: boolean;
  onChangeReferences: (references: References) => void;
};

const ChipName = ({ name }: { name: string }) => {
  const nameRef = useRef<HTMLSpanElement>(null);
  const [isTruncated, setTruncated] = useState(false);

  const onMouseEnter = () => {
    const element = nameRef.current;
    setTruncated(Boolean(element && element.scrollWidth > element.clientWidth));
  };

  return (
    <Tooltip title={isTruncated ? name : undefined} mouseEnterDelay={0.3}>
      <span ref={nameRef} className="chip-name" onMouseEnter={onMouseEnter}>
        {name}
      </span>
    </Tooltip>
  );
};

const findLabel = (options: DropdownOption[], id: number): string =>
  options.find((option) => option.value === id)?.label || `#${id}`;

const getNodeName = (node: Node): string => {
  const nodeData = node.data as { config?: { name?: string } } | undefined;
  return nodeData?.config?.name || node.type || node.id;
};

const Composer = (props: IProps) => {
  const { selectedNodes, isRunning } = props;
  const { translate } = useTranslation();
  const shownNodes = selectedNodes.slice(0, MAX_CHIPS);
  const hiddenCount = selectedNodes.length - shownNodes.length;
  const referenceCount =
    props.referenceWorkflowIds.length + props.referenceGroupIds.length;

  const references: References = {
    workflowIds: props.referenceWorkflowIds,
    groupIds: props.referenceGroupIds,
  };
  const referenceChips: ReferenceChip[] = [
    ...props.referenceWorkflowIds.map((id) => ({
      key: `workflow-${id}`,
      label: findLabel(props.workflowOptions, id),
      onRemove: () =>
        props.onChangeReferences({
          ...references,
          workflowIds: props.referenceWorkflowIds.filter(
            (workflowId) => workflowId !== id,
          ),
        }),
    })),
    ...props.referenceGroupIds.map((id) => ({
      key: `group-${id}`,
      label: `${translate("workflowAgent.referenceGroupPrefix")}: ${findLabel(
        props.groupOptions,
        id,
      )}`,
      onRemove: () =>
        props.onChangeReferences({
          ...references,
          groupIds: props.referenceGroupIds.filter((groupId) => groupId !== id),
        }),
    })),
  ];
  const shownReferenceChips = referenceChips.slice(0, MAX_CHIPS);
  const hiddenReferenceCount =
    referenceChips.length - shownReferenceChips.length;
  const hasChips = selectedNodes.length > 0 || referenceChips.length > 0;

  const referencePicker = (
    <ReferencePickerWrapper>
      <div className="reference-title">
        {translate("workflowAgent.basedOn")}
      </div>

      <Form layout="vertical" component="div">
        <Form.Item label={translate("workflowAgent.referenceWorkflows")}>
          <Select
            className="custom-select"
            mode="multiple"
            allowClear
            value={props.referenceWorkflowIds}
            onChange={(workflowIds: number[]) =>
              props.onChangeReferences({ ...references, workflowIds })
            }
            placeholder={translate(
              "workflowAgent.referenceWorkflowsPlaceholder",
            )}
            optionFilterProp="label"
            options={props.workflowOptions}
            getPopupContainer={(trigger) =>
              trigger.parentElement || document.body
            }
          />
        </Form.Item>

        <Form.Item label={translate("workflowAgent.referenceGroups")}>
          <Select
            className="custom-select"
            mode="multiple"
            allowClear
            value={props.referenceGroupIds}
            onChange={(groupIds: number[]) =>
              props.onChangeReferences({ ...references, groupIds })
            }
            placeholder={translate("workflowAgent.referenceGroupsPlaceholder")}
            optionFilterProp="label"
            options={props.groupOptions}
            getPopupContainer={(trigger) =>
              trigger.parentElement || document.body
            }
          />
        </Form.Item>
      </Form>
    </ReferencePickerWrapper>
  );

  return (
    <ComposerWrapper>
      <div className={props.canType ? "box" : "box disabled"}>
        {hasChips && (
          <div className="chips">
            {shownNodes.map((node) => (
              <span className="chip" key={node.id}>
                <ChipName name={getNodeName(node)} />
                <span
                  className="chip-remove"
                  role="button"
                  tabIndex={0}
                  aria-label={translate("workflowAgent.removeFromSelection")}
                  onClick={() => props.onDeselectNode(node.id)}
                >
                  <CloseIcon width={8} height={8} color="currentColor" />
                </span>
              </span>
            ))}

            {hiddenCount > 0 && (
              <span className="chip more">+{hiddenCount}</span>
            )}

            {shownReferenceChips.map((chip) => (
              <span className="chip reference" key={chip.key}>
                <BookIcon width={10} height={10} color="currentColor" />
                <ChipName name={chip.label} />
                <span
                  className="chip-remove"
                  role="button"
                  tabIndex={0}
                  aria-label={translate("workflowAgent.removeReference")}
                  onClick={chip.onRemove}
                >
                  <CloseIcon width={8} height={8} color="currentColor" />
                </span>
              </span>
            ))}

            {hiddenReferenceCount > 0 && (
              <span className="chip reference more">
                +{hiddenReferenceCount}
              </span>
            )}
          </div>
        )}

        <Input.TextArea
          ref={props.textAreaRef}
          className="custom-input"
          variant="borderless"
          value={props.value}
          disabled={!props.canType}
          onChange={(event) => props.onChange(event.target.value)}
          placeholder={props.placeholder}
          autoSize={{ minRows: 2, maxRows: 8 }}
          onPressEnter={(event) => {
            if (!event.shiftKey) {
              event.preventDefault();
              props.onSend();
            }
          }}
        />

        <div className="toolbar">
          <div className="toolbar-start">
            {props.canPickReferences && (
              <Popover
                trigger="click"
                placement="topLeft"
                content={referencePicker}
                arrow={false}
              >
                <Tooltip title={translate("workflowAgent.referenceTooltip")}>
                  <button
                    type="button"
                    className="round-button ghost"
                    aria-label={translate("workflowAgent.referenceTooltip")}
                  >
                    <span className="tool-icon">
                      <BookIcon width={14} height={14} color="currentColor" />
                      {referenceCount > 0 && (
                        <span className="tool-count">{referenceCount}</span>
                      )}
                    </span>
                  </button>
                </Tooltip>
              </Popover>
            )}
          </div>

          <div className="toolbar-end">
            {props.canReset && (
              <Tooltip title={translate("workflowAgent.resetChat")}>
                <button
                  type="button"
                  className="round-button reset"
                  aria-label={translate("workflowAgent.resetChat")}
                  disabled={isRunning}
                  onClick={props.onReset}
                >
                  <ReloadIcon width={14} height={14} color="currentColor" />
                </button>
              </Tooltip>
            )}

            {isRunning && !props.canType && (
              <StopButton
                label={translate("workflowAgent.stop")}
                onClick={props.onStop}
              />
            )}

            {props.canType && (
              <button
                type="button"
                className="round-button send"
                aria-label={props.sendLabel}
                disabled={!props.canSend}
                onClick={props.onSend}
              >
                <ArrowUpIcon width={16} height={16} color="currentColor" />
              </button>
            )}
          </div>
        </div>
      </div>
    </ComposerWrapper>
  );
};

export default Composer;
