import { Model, ModelStatic, Op, WhereOptions } from "sequelize";
import { ISetupStatus, StepType } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import {
  CampaignModel,
  PipelineExecutionModel,
  PipelineExecutionStepModel,
  PipelineModel,
  ProfileGroupModel,
  ProfileModel,
  WalletGroupModel,
  WalletModel,
  WorkflowModel,
} from "./index";

const getLastId = async (
  model: ModelStatic<Model<any, any>>,
  where: WhereOptions = {},
): Promise<number | null> => {
  const row: any = await model.findOne({
    attributes: ["id"],
    where,
    order: [["id", "DESC"]],
    raw: true,
  });
  return row?.id || null;
};

class SetupDB {
  // a workflow runs by itself or as a step of a pipeline
  private hasWorkflowRun = async (): Promise<boolean> => {
    const directRunId = await getLastId(PipelineExecutionModel, {
      workflowId: { [Op.not]: null },
    });
    const stepRunId = await getLastId(PipelineExecutionStepModel, {
      stepType: StepType.WORKFLOW,
      startedAt: { [Op.not]: null },
    });
    return Boolean(directRunId || stepRunId);
  };

  // the group can't be changed after a campaign is created, so campaigns without a group are left out
  private getCampaignStatus = async () => {
    const listRow: any[] = await CampaignModel.findAll({
      attributes: ["id"],
      where: { profileGroupId: { [Op.not]: null } },
      include: [
        { model: WorkflowModel, attributes: ["id"], required: false },
        { model: PipelineModel, attributes: ["id"], required: false },
      ],
      order: [["id", "DESC"]],
      raw: false,
    });
    const listCampaign = listRow.map((row) => row.toJSON());
    const hasReadyCampaign = listCampaign.some(
      (campaign) =>
        campaign.Workflows?.length > 0 || campaign.Pipelines?.length > 0,
    );

    return {
      hasReadyCampaign,
      incompleteCampaignId: hasReadyCampaign
        ? null
        : listCampaign[0]?.id || null,
    };
  };

  getSetupStatus = async (): Promise<[ISetupStatus | null, Error | null]> => {
    try {
      const lastWorkflowId = await getLastId(WorkflowModel);
      const hasWorkflowRun = await this.hasWorkflowRun();
      const lastProfileGroupId = await getLastId(ProfileGroupModel);
      const lastProfileId = await getLastId(ProfileModel);
      const campaignStatus = await this.getCampaignStatus();
      const lastWalletGroupId = await getLastId(WalletGroupModel);
      const lastWalletId = await getLastId(WalletModel);

      return [
        {
          lastWorkflowId,
          hasWorkflowRun,
          lastProfileGroupId,
          hasProfile: Boolean(lastProfileId),
          ...campaignStatus,
          lastWalletGroupId,
          hasWallet: Boolean(lastWalletId),
        },
        null,
      ];
    } catch (err: any) {
      logEveryWhere({ message: `getSetupStatus() error: ${err?.message}` });
      return [null, err];
    }
  };
}

export const setupDB = new SetupDB();
