import { Op } from "sequelize";
import { IScheduleStep, ScheduleStepTargetType } from "@/electron/type";
import {
  ScheduleStepModel,
  CampaignModel,
  WorkflowModel,
  PipelineModel,
} from "./index";
import { logEveryWhere } from "@/electron/service/util";
import { formatScheduleStep } from "@/electron/service/formatData";
import { pipelineExecutionDB } from "./pipelineExecution";

class ScheduleStepDB {
  enrichSteps = async (
    listScheduleStep: IScheduleStep[],
  ): Promise<IScheduleStep[]> => {
    const workflowIds = listScheduleStep
      .filter(
        (scheduleStep) =>
          scheduleStep.targetType === ScheduleStepTargetType.WORKFLOW,
      )
      .map((scheduleStep) => scheduleStep.targetId!);
    const pipelineIds = listScheduleStep
      .filter(
        (scheduleStep) =>
          scheduleStep.targetType === ScheduleStepTargetType.PIPELINE,
      )
      .map((scheduleStep) => scheduleStep.targetId!);

    const [listWorkflow, listPipeline] = await Promise.all([
      workflowIds.length
        ? WorkflowModel.findAll({
            where: { id: { [Op.in]: workflowIds } },
            raw: true,
          })
        : Promise.resolve([]),
      pipelineIds.length
        ? PipelineModel.findAll({
            where: { id: { [Op.in]: pipelineIds } },
            raw: true,
          })
        : Promise.resolve([]),
    ]);

    const workflowById = new Map(
      (listWorkflow as any[]).map((workflow) => [workflow.id, workflow]),
    );
    const pipelineById = new Map(
      (listPipeline as any[]).map((pipeline) => [pipeline.id, pipeline]),
    );

    const scheduleStepIds = listScheduleStep
      .map((scheduleStep) => scheduleStep.id)
      .filter((id): id is number => Boolean(id));
    const latestLogsMap =
      await pipelineExecutionDB.getLatestExecutionByScheduleStepIds(
        scheduleStepIds,
      );

    return listScheduleStep.map((scheduleStep) => ({
      ...scheduleStep,
      targetWorkflow:
        scheduleStep.targetType === ScheduleStepTargetType.WORKFLOW
          ? workflowById.get(scheduleStep.targetId) || undefined
          : undefined,
      targetPipeline:
        scheduleStep.targetType === ScheduleStepTargetType.PIPELINE
          ? pipelineById.get(scheduleStep.targetId) || undefined
          : undefined,
      lastLog: scheduleStep.id ? latestLogsMap.get(scheduleStep.id) : undefined,
    }));
  };

  getListStepForSchedule = async (
    scheduleId: number,
  ): Promise<IScheduleStep[]> => {
    try {
      const data = await ScheduleStepModel.findAll({
        where: { scheduleId },
        order: [["order", "ASC"]],
        include: [{ model: CampaignModel, as: "campaign", required: false }],
        raw: false,
      });
      const listScheduleStep = (data as any[]).map((item) =>
        formatScheduleStep(item),
      );
      return await this.enrichSteps(listScheduleStep);
    } catch (err: any) {
      logEveryWhere({
        message: `getListStepForSchedule() error: ${err?.message}`,
      });
      return [];
    }
  };

  createStep = async (
    scheduleStep: IScheduleStep,
  ): Promise<[any, Error | null]> => {
    try {
      const created = await ScheduleStepModel.create(
        {
          ...scheduleStep,
          createAt: new Date().getTime(),
          updateAt: new Date().getTime(),
        },
        { raw: false },
      );
      return [created, null];
    } catch (err: any) {
      logEveryWhere({ message: `createStep() error: ${err?.message}` });
      return [null, err];
    }
  };

  updateStep = async (scheduleStep: IScheduleStep): Promise<Error | null> => {
    try {
      await ScheduleStepModel.update(
        { ...scheduleStep, updateAt: new Date().getTime() },
        { where: { id: scheduleStep.id } },
      );
      return null;
    } catch (err: any) {
      logEveryWhere({ message: `updateStep() error: ${err?.message}` });
      return err;
    }
  };

  deleteStep = async (condition: any): Promise<Error | null> => {
    try {
      await ScheduleStepModel.destroy({ where: condition });
      return null;
    } catch (err: any) {
      logEveryWhere({ message: `deleteStep() error: ${err?.message}` });
      return err;
    }
  };
}

const scheduleStepDB = new ScheduleStepDB();
export { scheduleStepDB };
