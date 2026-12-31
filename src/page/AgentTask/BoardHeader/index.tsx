import { Fragment, useEffect } from "react";
import { connect } from "react-redux";
import { Alert, Button, Select, Switch, Tooltip, message } from "antd";
import { RootState } from "@/redux/store";
import {
  IAgentProfile,
  IAgentTaskBoard,
  IAgentTaskFilter,
  IPreference,
  LLMProvider,
} from "@/electron/type";
import { TASK_PRIORITY_OPTIONS } from "@/config/agentTask";
import { useGetListAgentProfile } from "@/hook/agentProfile";
import { useUpdatePreference } from "@/hook";
import { useTranslation } from "@/hook/useTranslation";
import { isLLMConfigured } from "@/service/llmSetting";
import { SearchInput } from "@/component";
import LastUpdated from "../LastUpdated";
import { Wrapper, OptionWrapper } from "./style";

const PRIORITY_FILTER_OPTIONS = [...TASK_PRIORITY_OPTIONS].reverse();

type IProps = {
  taskBoard: IAgentTaskBoard;
  searchText: string;
  onChangeSearchText: (text: string) => void;
  filter: IAgentTaskFilter;
  onChangeFilter: (filter: IAgentTaskFilter) => void;
  onCreate: () => void;
  listAgentProfile: IAgentProfile[];
  preference: IPreference | null;
};

const BoardHeader = (props: IProps) => {
  const {
    taskBoard,
    searchText,
    onChangeSearchText,
    filter,
    onChangeFilter,
    onCreate,
    listAgentProfile,
    preference,
  } = props;
  const { translate } = useTranslation();
  const { getListAgentProfile } = useGetListAgentProfile();
  const { updatePreference } = useUpdatePreference();

  useEffect(() => {
    getListAgentProfile({ page: 1, pageSize: 1000 });
  }, []);

  const isAgentTaskPaused = Boolean(preference?.isStopAllAgentTask);
  const mainProfile = (listAgentProfile || []).find(
    (profile) => profile.isMainAgent,
  );
  const mainAgentProvider =
    (mainProfile?.llmProvider as LLMProvider) || LLMProvider.CLAUDE;

  const agentOptions = (listAgentProfile || []).map((agent) => ({
    label: agent.name,
    value: agent.id,
    activeCount: taskBoard.runningCount[agent.id!] || 0,
  }));

  const onToggleAgentTask = async (checked: boolean) => {
    await updatePreference({
      id: preference?.id,
      isStopAllAgentTask: !checked,
    });

    if (checked) {
      message.info(translate("agentTaskResumedMessage"));
    } else {
      message.warning(translate("agentTaskPausedMessage"));
    }
  };

  return (
    <Fragment>
      <Wrapper>
        <div className="header-filters">
          <SearchInput
            placeholder={translate("agentTaskFilterSearchPlaceholder")}
            value={searchText}
            onChange={onChangeSearchText}
            style={{ width: "30rem" }}
          />

          <Select
            className="filter-select custom-select"
            placeholder={translate("agentTaskFilterPriorityPlaceholder")}
            options={PRIORITY_FILTER_OPTIONS}
            value={filter.priority}
            onChange={(value) => onChangeFilter({ ...filter, priority: value })}
            allowClear
            size="large"
          />

          <Select
            className="filter-select custom-select"
            placeholder={translate("agentTaskFilterAgentPlaceholder")}
            options={agentOptions}
            value={filter.assignedAgentId}
            onChange={(value) =>
              onChangeFilter({ ...filter, assignedAgentId: value })
            }
            allowClear
            size="large"
            optionRender={(option) => (
              <OptionWrapper>
                <div className="name">{option.data.label}</div>
                <div className="description">
                  {option.data.activeCount > 0
                    ? `${option.data.activeCount} active task${option.data.activeCount > 1 ? "s" : ""}`
                    : translate("agentTaskNoActiveTasksLabel")}
                </div>
              </OptionWrapper>
            )}
          />

          <Tooltip
            title={
              isAgentTaskPaused
                ? translate("agentTaskSwitchPaused")
                : translate("agentTaskSwitchActive")
            }
          >
            <Switch
              checkedChildren={translate("schedule.switchOn")}
              unCheckedChildren={translate("schedule.switchOff")}
              onChange={onToggleAgentTask}
              checked={!isAgentTaskPaused}
            />
          </Tooltip>
        </div>

        <div className="header-right">
          <LastUpdated taskBoard={taskBoard} />

          <Button type="primary" onClick={onCreate}>
            {translate("agentTaskNewTaskButton")}
          </Button>
        </div>
      </Wrapper>

      {!isLLMConfigured(preference, mainAgentProvider) && (
        <Alert
          type="warning"
          title={translate("agentTaskLlmNotConfiguredWarning")}
          showIcon
        />
      )}
    </Fragment>
  );
};

export default connect((state: RootState) => ({
  listAgentProfile: state?.AgentProfile?.listAgentProfile,
  preference: state?.Preference?.preference,
}))(BoardHeader);
