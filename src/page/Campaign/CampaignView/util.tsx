import _ from "lodash";
import { Tooltip, Dropdown, Badge } from "antd";
import {
  ICampaign,
  IPipeline,
  IRunningWorkflow,
  IWorkflow,
} from "@/electron/type";
import { IListItem } from "@/component/ListItemCell";
import { trimText } from "@/service/util";
import { EMPTY_STRING } from "@/config/constant";
import { OptionWrapper } from "./style";

export const renderListWorkflowTooltip = (
  campaign: ICampaign,
  onViewWorkflow: (campaign: ICampaign, workflowId: number) => void,
  listRunningWorkflow: IRunningWorkflow[],
  translate: any,
  trigger: JSX.Element,
) => {
  const { listWorkflow = [] } = campaign || {};

  if (listWorkflow?.length === 0) {
    return trigger;
  }

  const items = listWorkflow?.map((workflow: IWorkflow, index: number) => ({
    key: workflow?.id!,
    label: (
      <OptionWrapper onClick={() => onViewWorkflow(campaign, workflow?.id!)}>
        <div className="name">
          {index + 1}. {workflow?.name}
          {_.find(listRunningWorkflow, {
            campaignId: campaign?.id,
            workflowId: workflow?.id,
          }) && (
            <Tooltip title={translate("running")}>
              <Badge status="success" style={{ marginLeft: "1rem" }} />
            </Tooltip>
          )}
        </div>

        <div className="description">
          {trimText(workflow?.note || "", 60) || EMPTY_STRING}
        </div>
      </OptionWrapper>
    ),
  }));

  return (
    <Dropdown menu={{ items }} placement="bottomRight">
      {trigger}
    </Dropdown>
  );
};

export const getListRunTarget = (
  campaign: ICampaign,
  onViewWorkflow: (campaign: ICampaign, workflowId: number) => void,
  onViewPipeline: (pipeline: IPipeline) => void,
  listRunningWorkflow: IRunningWorkflow[],
): IListItem[] => {
  const listWorkflow = campaign?.listWorkflow || [];
  const listPipeline = campaign?.listPipeline || [];

  return [
    ...listWorkflow.map((workflow) => ({
      key: `workflow-${workflow.id}`,
      name: workflow.name,
      description: trimText(workflow.note || "", 60),
      isRunning: _.some(listRunningWorkflow, {
        campaignId: campaign.id,
        workflowId: workflow.id,
      }),
      onClick: () => onViewWorkflow(campaign, workflow.id!),
    })),
    ...listPipeline.map((pipeline) => ({
      key: `pipeline-${pipeline.id}`,
      name: pipeline.name,
      description: trimText(pipeline.note || "", 60),
      isRunning: _.some(listRunningWorkflow, {
        campaignId: campaign.id,
        pipelineId: pipeline.id,
      }),
      onClick: () => onViewPipeline(pipeline),
    })),
  ];
};
