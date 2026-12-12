import _ from "lodash";
import { Op } from "sequelize";
import {
  PipelineStepModel,
  WorkflowModel,
  CampaignModel,
  PipelineModel,
} from "./index";
import { IPipelineStep } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { encryptionService } from "@/electron/service/encrypt";
import { formatDBResponse, formatStep } from "@/electron/service/formatData";

class PipelineStepDB {
  getAllStep = async (
    listStep: IPipelineStep[],
  ): Promise<[IPipelineStep[] | null, Error | null]> => {
    try {
      if (listStep?.length === 0) {
        return [[], null];
      }
      let listData: any[] = await PipelineStepModel.findAll({
        where: {
          [Op.or]: listStep?.map((job) => {
            if (job?.campaignId && job?.workflowId) {
              return {
                campaignId: job?.campaignId,
                workflowId: job?.workflowId,
              };
            }

            return job;
          }),
        },
        include: [
          { model: WorkflowModel, required: false, as: "workflow" },
          { model: CampaignModel, required: false, as: "campaign" },
        ],
        raw: false,
      });
      listData = listData?.map((data: any) => formatStep(data));
      return [listData || [], null];
    } catch (err: any) {
      logEveryWhere({ message: `getAllStep() error: ${err?.message}` });
      return [null, err];
    }
  };

  createStep = async (data: any): Promise<[any, Error | null]> => {
    try {
      const createdStep: any = await PipelineStepModel.create(
        {
          ...data,
          encryptKey: data?.encryptKey
            ? encryptionService.encryptData(data?.encryptKey)
            : "",
          createAt: new Date().getTime(),
          updateAt: new Date().getTime(),
        },
        {
          raw: false,
        },
      );

      return [createdStep, null];
    } catch (err: any) {
      logEveryWhere({ message: `createStep() error: ${err?.message}` });
      return [null, err];
    }
  };

  getOneStep = async (
    id: number,
  ): Promise<[IPipelineStep | null, Error | null]> => {
    try {
      const data = await PipelineStepModel.findOne({
        where: { id },
        include: [{ model: PipelineModel, required: false, as: "pipeline" }],
        raw: false,
      });

      if (!data) {
        return [null, null];
      }
      return [formatStep(data), null];
    } catch (err: any) {
      logEveryWhere({ message: `getOneStep() error: ${err?.message}` });
      return [null, err];
    }
  };

  updateStep = async (
    data: IPipelineStep,
  ): Promise<[IPipelineStep | null, Error | null]> => {
    try {
      const updateData: any = _.omit(
        {
          ...data,
          updateAt: new Date().getTime(),
        },
        ["id", "encryptKey", "hasEncryptKey"],
      );

      // Only update encryptKey when explicitly provided
      if (data?.encryptKey !== undefined) {
        updateData.encryptKey = data.encryptKey
          ? encryptionService.encryptData(data.encryptKey)
          : "";
      }

      await PipelineStepModel.update(updateData, {
        where: { id: data?.id },
      });

      return await this.getOneStep(data?.id!);
    } catch (err: any) {
      logEveryWhere({ message: `updateStep() error: ${err?.message}` });
      return [null, err];
    }
  };

  getEncryptKey = async (
    id: number,
  ): Promise<[string | null, Error | null]> => {
    try {
      const data = await PipelineStepModel.findOne({
        where: { id },
        attributes: ["encryptKey"],
        raw: false,
      });
      const formatedData = formatDBResponse(data as any);
      if (!formatedData?.encryptKey) {
        return ["", null];
      }
      return [
        encryptionService.decryptData(formatedData.encryptKey) || "",
        null,
      ];
    } catch (err: any) {
      return [null, err];
    }
  };

  deleteStep = async (condition: any): Promise<Error | null> => {
    try {
      await PipelineStepModel.destroy({ where: condition });
      return null;
    } catch (err: any) {
      logEveryWhere({ message: `deleteStep() error: ${err?.message}` });
      return err;
    }
  };
}

const pipelineStepDB = new PipelineStepDB();
export { pipelineStepDB };
