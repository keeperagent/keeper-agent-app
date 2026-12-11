import { useCallback, useEffect, useState } from "react";
import { Popover, FormInstance, Input } from "antd";
import { connect, useSelector } from "react-redux";
import { Node } from "@xyflow/react";
import _ from "lodash";
import { RootState } from "@/redux/store";
import { MagicIcon } from "@/component/Icon";
import {
  ICampaign,
  IWorkflowVariable,
  IWorkflow,
  SETTING_TYPE,
  WorkflowVariableSourceType,
  ISetting,
} from "@/electron/type";
import { settingSelector } from "@/redux/setting";
import { getVariableFromCampaign } from "@/component/Workflow/util";
import {
  getVariablesFromNodes,
  getHandoffChainWorkflows,
  getPreviousOutputVariables,
} from "./util";
import { removeSpecialCharacter } from "@/component/Workflow/Panel/util";
import { useTranslation } from "@/hook";
import { useGetListSetting } from "@/hook/setting";
import { useGetListSchedule } from "@/hook/schedule";
import { ListVariableWrapper, PopoverContentWrapper, Wrapper } from "./style";
import Variable from "./Variable";

type IProps = {
  selectedCampaign: ICampaign | null;
  selectedWorkflow: IWorkflow | null;
  form?: FormInstance;
  fieldName?: string | (string | number)[];
  nodes: Node[];
  isAppend?: boolean;
  hideText?: boolean;
  indexOfValue?: number;
  onChange?: (value: string) => void;
  useJavascriptVariable?: boolean;
};

export const getVariableFormat = (variable: any) => {
  return `{{${variable}}}`;
};

const WorkflowVariable = (props: IProps) => {
  const { translate } = useTranslation();
  const {
    selectedCampaign,
    selectedWorkflow,
    form,
    fieldName,
    nodes,
    isAppend,
    hideText,
    indexOfValue,
    onChange,
    useJavascriptVariable,
  } = props;
  const [currentValue, setCurrentValue] = useState("");
  const [searchText, setSearchText] = useState("");
  const { getListSetting } = useGetListSetting();
  const listSetting = useSelector(
    (state: RootState) => settingSelector(state).listSetting,
  );
  const { getListSchedule } = useGetListSchedule();
  const listSchedule = useSelector(
    (state: RootState) => state?.Schedule?.listSchedule || [],
  );

  useEffect(() => {
    getListSetting({
      page: 1,
      pageSize: 1000,
      type: SETTING_TYPE.WORKFLOW_GLOBAL_VARIABLE,
    });
  }, []);

  useEffect(() => {
    if (!selectedWorkflow?.id) {
      return;
    }
    getListSchedule({
      page: 1,
      pageSize: 999,
      workflowId: selectedWorkflow.id,
    });
  }, [selectedWorkflow?.id]);

  useEffect(() => {
    if (fieldName && form) {
      let value = form?.getFieldValue(fieldName);
      if (indexOfValue !== undefined) {
        value = value?.[indexOfValue];
      }
      setCurrentValue(value);
    }
  }, [fieldName, form]);

  const renderListVariable = useCallback(() => {
    const mapVariable: { [key: string]: IWorkflowVariable } = {};

    // global variables — lowest priority
    listSetting
      .filter(
        (item: ISetting) => item.type === SETTING_TYPE.WORKFLOW_GLOBAL_VARIABLE,
      )
      .forEach((item) => {
        if (item.workflowGlobalVariable?.variable) {
          const { variable, label } = item.workflowGlobalVariable;
          mapVariable[variable] = {
            variable,
            label: label || variable,
            sourceType: WorkflowVariableSourceType.GLOBAL,
          };
        }
      });

    // workflow config default — second priority, a previous-workflow output
    // must still replace a same-named default (see previousOutputs below)
    selectedWorkflow?.listVariable?.forEach((variable: IWorkflowVariable) => {
      if (variable?.variable) {
        mapVariable[variable?.variable] = {
          ...variable,
          sourceType: WorkflowVariableSourceType.WORKFLOW,
        };
      }
    });

    // output of an earlier workflow — third priority: overrides global and this
    // workflow's own config default, but must not override profile-owned data
    // (handoff-chain, campaign) or locally produced node values, which are
    // written after this and so correctly take precedence below
    const previousOutputs = selectedWorkflow?.id
      ? getPreviousOutputVariables(listSchedule, selectedWorkflow.id, translate)
      : [];
    previousOutputs.forEach((variable: IWorkflowVariable) => {
      mapVariable[variable.variable] = variable;
    });

    // handoff-chain variables — fourth priority
    const handoffChainWorkflows = selectedWorkflow?.id
      ? getHandoffChainWorkflows(listSchedule, selectedWorkflow.id)
      : [];
    handoffChainWorkflows.forEach((chainWorkflow: IWorkflow) => {
      try {
        const parsedData = JSON.parse(chainWorkflow.data || "{}");
        const otherNodes: Node[] = parsedData.nodes || [];
        const otherVars = getVariablesFromNodes(otherNodes, translate);
        Object.values(otherVars).forEach((variable: IWorkflowVariable) => {
          mapVariable[variable.variable] = {
            ...variable,
            sourceLabel: `${translate("from")} ${chainWorkflow.name}`,
            sourceType: WorkflowVariableSourceType.OTHER_WORKFLOW,
          };
        });
      } catch {}
    });

    // get variable from Campaign — fifth priority
    if (selectedCampaign) {
      const listVariableOfCampaign = getVariableFromCampaign(
        selectedCampaign,
        translate,
      );
      listVariableOfCampaign?.forEach((variable: IWorkflowVariable) => {
        if (variable?.variable) {
          mapVariable[variable?.variable] = {
            ...variable,
            sourceType: WorkflowVariableSourceType.WORKFLOW,
          };
        }
      });
    }

    // get variable from current nodes — highest priority
    const currentNodeVars = getVariablesFromNodes(
      nodes,
      translate,
      selectedCampaign,
    );
    Object.entries(currentNodeVars).forEach(([key, variable]) => {
      mapVariable[key] = {
        ...variable,
        sourceType: WorkflowVariableSourceType.WORKFLOW,
      };
    });

    let listVariable = Object.values(mapVariable);
    listVariable = _.sortBy(
      listVariable,
      (variable: IWorkflowVariable) => variable?.variable,
    );

    const totalCount = listVariable.length;

    if (searchText) {
      const regex = new RegExp(
        removeSpecialCharacter(searchText.toLowerCase()),
        "i",
      );
      listVariable = listVariable.filter(
        (variable: IWorkflowVariable) =>
          regex.test(variable?.variable?.toLowerCase()) ||
          regex.test(variable?.label?.toLowerCase() || "") ||
          regex.test(variable?.sourceLabel?.toLowerCase() || ""),
      );
    }

    return (
      <PopoverContentWrapper>
        {totalCount > 10 && (
          <div className="search">
            <Input
              className="custom-input"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={translate("button.search")}
              allowClear
            />
          </div>
        )}

        <ListVariableWrapper>
          {listVariable?.map((variable: IWorkflowVariable, index: number) => (
            <Variable
              variable={variable}
              key={index}
              onClick={() => onSelectVariable(variable?.variable)}
              isActive={currentValue === getVariableFormat(variable?.variable)}
              useJavascriptVariable={useJavascriptVariable}
            />
          ))}
        </ListVariableWrapper>
      </PopoverContentWrapper>
    );
  }, [
    selectedCampaign,
    selectedWorkflow,
    nodes,
    translate,
    currentValue,
    listSetting,
    listSchedule,
    searchText,
  ]);

  const onSelectVariable = (variable: any) => {
    let value = getVariableFormat(variable);
    if (fieldName && form) {
      const preValue = form?.getFieldValue(fieldName);
      if (isAppend && preValue) {
        value = `${preValue} ${value}`;
      }

      if (indexOfValue !== undefined) {
        const newValues = preValue ? [...preValue] : [];
        newValues[indexOfValue] = value;
        form.setFieldValue(fieldName, newValues);
      } else {
        form.setFieldValue(fieldName, value);
      }
    }

    setCurrentValue(value);
    onChange && onChange(value);
  };

  return (
    <Popover content={renderListVariable()} placement="right">
      <Wrapper>
        <div className="button">
          {!hideText && (
            <div className="text">{translate("select.variable")}</div>
          )}
          <div className="icon">
            <MagicIcon />
          </div>
        </div>
      </Wrapper>
    </Popover>
  );
};

export default connect(
  (state: RootState) => ({
    selectedCampaign: state?.Campaign?.selectedCampaign,
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
    nodes: state?.WorkflowRunner?.flowData?.present?.nodes,
  }),
  {},
)(WorkflowVariable);
