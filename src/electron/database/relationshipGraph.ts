import { Model, ModelStatic, Op } from "sequelize";
import {
  AgentProfileModel,
  AgentSkillModel,
  AgentTaskModel,
  CampaignModel,
  CampaignProfileModel,
  PipelineModel,
  PipelineStepModel,
  McpServerModel,
  ScheduleModel,
  ScheduleStepModel,
  WalletGroupModel,
  WalletModel,
  WorkflowModel,
} from "./index";
import { logEveryWhere } from "@/electron/service/util";
import { ScheduleStepTargetType } from "@/electron/type";

const findAssociationAlias = (
  sourceModel: ModelStatic<Model>,
  targetModel: ModelStatic<Model>,
): string => {
  const associations = sourceModel.associations || {};
  const alias = Object.keys(associations).find(
    (key) => associations[key].target === targetModel,
  );
  if (!alias) {
    throw new Error(
      `No association found between ${sourceModel.name} and ${targetModel.name}`,
    );
  }
  return alias;
};

const AGENT_TASK_GRAPH_LIMIT = 200;

class RelationshipGraphDB {
  async getAllWallets(): Promise<[any[] | null, Error | null]> {
    try {
      const wallets = await WalletModel.findAll({
        attributes: ["id", "address", "groupId", "isEncrypted"],
        raw: true,
      });
      return [wallets, null];
    } catch (err: any) {
      logEveryWhere({ message: `getAllWallets() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getAllWalletGroups(): Promise<[any[] | null, Error | null]> {
    try {
      const walletGroups = await WalletGroupModel.findAll({
        attributes: ["id", "name", "portfolioApp"],
        raw: true,
      });
      return [walletGroups, null];
    } catch (err: any) {
      logEveryWhere({ message: `getAllWalletGroups() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getAllCampaigns(): Promise<[any[] | null, Error | null]> {
    try {
      const campaigns = await CampaignModel.findAll({
        attributes: ["id", "name"],
        raw: true,
      });
      return [campaigns, null];
    } catch (err: any) {
      logEveryWhere({ message: `getAllCampaigns() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getAllWorkflows(): Promise<[any[] | null, Error | null]> {
    try {
      const workflows = await WorkflowModel.findAll({
        attributes: ["id", "name"],
        raw: true,
      });
      return [workflows, null];
    } catch (err: any) {
      logEveryWhere({ message: `getAllWorkflows() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getAllAgentProfiles(): Promise<[any[] | null, Error | null]> {
    try {
      const agentProfiles = await AgentProfileModel.findAll({
        attributes: ["id", "name", "allowedMcpServerIds", "allowedSkillIds"],
        raw: true,
      });
      return [agentProfiles, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getAllAgentProfiles() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async getAllMcpServers(): Promise<[any[] | null, Error | null]> {
    try {
      const mcpServers = await McpServerModel.findAll({
        attributes: ["id", "name"],
        raw: true,
      });
      return [mcpServers, null];
    } catch (err: any) {
      logEveryWhere({ message: `getAllMcpServers() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getAllAgentSkills(): Promise<[any[] | null, Error | null]> {
    try {
      const agentSkills = await AgentSkillModel.findAll({
        attributes: ["id", "name"],
        raw: true,
      });
      return [agentSkills, null];
    } catch (err: any) {
      logEveryWhere({ message: `getAllAgentSkills() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getAllAgentTasks(): Promise<[any[] | null, Error | null]> {
    try {
      const agentTasks = await AgentTaskModel.findAll({
        attributes: ["id", "title", "assignedAgentId"],
        order: [["createAt", "DESC"]],
        limit: AGENT_TASK_GRAPH_LIMIT,
        raw: true,
      });
      return [agentTasks, null];
    } catch (err: any) {
      logEveryWhere({ message: `getAllAgentTasks() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getAllSchedules(): Promise<[any[] | null, Error | null]> {
    try {
      const schedules = await ScheduleModel.findAll({
        attributes: ["id", "name"],
        raw: true,
      });
      return [schedules, null];
    } catch (err: any) {
      logEveryWhere({ message: `getAllSchedules() error: ${err?.message}` });
      return [null, err];
    }
  }

  async getCampaignProfileWalletLinks(): Promise<[any[] | null, Error | null]> {
    try {
      const campaignProfiles = await CampaignProfileModel.findAll({
        attributes: ["campaignId", "walletId", "walletGroupId"],
        include: [
          { model: WalletModel, attributes: ["groupId"], as: "wallet" },
        ],
      });
      return [campaignProfiles, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getCampaignProfileWalletLinks() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  // Returns [{ campaignId, workflowIds: number[] }]
  async getCampaignWorkflowLinks(): Promise<[any[] | null, Error | null]> {
    try {
      const workflowAlias = findAssociationAlias(CampaignModel, WorkflowModel);
      const campaigns = await CampaignModel.findAll({
        attributes: ["id"],
        include: [
          { model: WorkflowModel, attributes: ["id"], as: workflowAlias },
        ],
      });
      return [
        campaigns.map((campaign: any) => ({
          campaignId: campaign.id,
          workflowIds: (campaign[workflowAlias] || []).map(
            (workflow: any) => workflow.id,
          ),
        })),
        null,
      ];
    } catch (err: any) {
      logEveryWhere({
        message: `getCampaignWorkflowLinks() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async getScheduleStepLinks(): Promise<[any[] | null, Error | null]> {
    try {
      const scheduleStepAlias = findAssociationAlias(
        ScheduleModel,
        ScheduleStepModel,
      );
      const schedules = await ScheduleModel.findAll({
        attributes: ["id"],
        include: [
          {
            model: ScheduleStepModel,
            as: scheduleStepAlias,
            attributes: ["targetType", "targetId", "campaignId"],
          },
        ],
      });

      const pipelineIds = new Set<number>();
      schedules.forEach((schedule: any) => {
        (schedule[scheduleStepAlias] || []).forEach((scheduleStep: any) => {
          if (
            scheduleStep.targetType === ScheduleStepTargetType.PIPELINE &&
            scheduleStep.targetId
          ) {
            pipelineIds.add(scheduleStep.targetId);
          }
        });
      });

      const pipelineStepsByPipelineId = new Map<number, any[]>();
      if (pipelineIds.size > 0) {
        const pipelineStepAlias = findAssociationAlias(
          PipelineModel,
          PipelineStepModel,
        );
        const pipelines = await PipelineModel.findAll({
          where: { id: { [Op.in]: Array.from(pipelineIds) } },
          attributes: ["id"],
          include: [
            {
              model: PipelineStepModel,
              as: pipelineStepAlias,
              attributes: ["workflowId", "agentProfileId"],
            },
          ],
        });
        pipelines.forEach((pipeline: any) => {
          pipelineStepsByPipelineId.set(
            pipeline.id,
            pipeline[pipelineStepAlias] || [],
          );
        });
      }

      return [
        schedules.map((schedule: any) => {
          const jobs: any[] = [];
          (schedule[scheduleStepAlias] || []).forEach((scheduleStep: any) => {
            if (
              scheduleStep.targetType === ScheduleStepTargetType.WORKFLOW &&
              scheduleStep.targetId
            ) {
              jobs.push({
                campaignId: scheduleStep.campaignId,
                workflowId: scheduleStep.targetId,
                agentProfileId: null,
              });
            } else if (
              scheduleStep.targetType === ScheduleStepTargetType.PIPELINE &&
              scheduleStep.targetId
            ) {
              const pipelineSteps =
                pipelineStepsByPipelineId.get(scheduleStep.targetId) || [];
              pipelineSteps.forEach((pipelineStep: any) => {
                jobs.push({
                  campaignId: scheduleStep.campaignId,
                  workflowId: pipelineStep.workflowId,
                  agentProfileId: pipelineStep.agentProfileId,
                });
              });
            }
          });
          return { scheduleId: schedule.id, jobs };
        }),
        null,
      ];
    } catch (err: any) {
      logEveryWhere({
        message: `getScheduleStepLinks() error: ${err?.message}`,
      });
      return [null, err];
    }
  }
}

export const relationshipGraphDB = new RelationshipGraphDB();
