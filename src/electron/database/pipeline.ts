import { Op, Model } from "sequelize";
import _ from "lodash";
import {
  IGetListResponse,
  IPipeline,
  IPipelineStep,
  ISorter,
} from "@/electron/type";
import {
  db,
  PipelineModel,
  PipelineStepModel,
  WorkflowModel,
  CampaignModel,
} from "./index";
import { SORT_ORDER } from "@/electron/constant";
import { logEveryWhere } from "@/electron/service/util";
import { formatPipeline } from "@/electron/service/formatData";
import { pipelineStepDB } from "./pipelineStep";
import { pipelineExecutionDB } from "./pipelineExecution";
import { scheduleDB } from "./schedule";

class PipelineDB {
  private enrichPipelines = async (
    listPipeline: IPipeline[],
  ): Promise<IPipeline[]> => {
    const allStepIds: number[] = [];
    for (const pipeline of listPipeline) {
      for (const job of pipeline?.listStep || []) {
        if (job.id) {
          allStepIds.push(job.id);
        }
      }
    }
    if (allStepIds.length > 0) {
      const latestLogsMap =
        await pipelineExecutionDB.getLatestStepByPipelineStepIds(allStepIds);
      for (const pipeline of listPipeline) {
        pipeline.listStep = (pipeline?.listStep || []).map(
          (job: IPipelineStep) => ({
            ...job,
            lastLog: job.id ? latestLogsMap.get(job.id) : undefined,
          }),
        );
      }
    }

    const pipelineIds = listPipeline.map((pipeline) => pipeline.id!);
    const recentRunMap =
      await pipelineExecutionDB.getRecentExecutionsByPipeline(pipelineIds);
    for (const pipeline of listPipeline) {
      pipeline.recentExecutions = recentRunMap.get(pipeline.id!) || [];
      pipeline.lastRun = _.last(pipeline.recentExecutions);
    }

    const [listScheduleByPipeline] =
      await scheduleDB.getListScheduleByPipelineId(pipelineIds);
    for (const pipeline of listPipeline) {
      let listUsingSchedule = (listScheduleByPipeline || [])
        .filter((item) => item.pipelineId === pipeline.id)
        .map((item) => item.schedule);
      listUsingSchedule = _.uniqBy(listUsingSchedule, "id");
      listUsingSchedule = _.sortBy(listUsingSchedule, "createAt");
      pipeline.listSchedule = listUsingSchedule;
    }

    return listPipeline;
  };

  getAllPipelineId = async (): Promise<number[]> => {
    try {
      const listRow: any[] = await PipelineModel.findAll({
        attributes: ["id"],
        raw: true,
      });
      return listRow.map((row) => row.id);
    } catch (err: any) {
      logEveryWhere({ message: `getAllPipelineId() error: ${err?.message}` });
      return [];
    }
  };

  getListPipeline = async (
    page: number,
    pageSize: number,
    searchText?: string,
    sortField?: ISorter,
    workflowId?: number,
    listMatchId?: number[], // ids that match the status filter
  ): Promise<[IGetListResponse<IPipeline> | null, Error | null]> => {
    try {
      let condition: any = searchText
        ? {
            [Op.or]: [
              { name: { [Op.like]: `%${searchText}%` } },
              { note: { [Op.like]: `%${searchText}%` } },
            ],
          }
        : {};

      if (workflowId) {
        const matchingSteps = await PipelineStepModel.findAll({
          where: { workflowId },
          attributes: ["pipelineId"],
          raw: true,
        });
        const pipelineIds = Array.from(
          new Set((matchingSteps as any[]).map((step) => step.pipelineId)),
        );
        condition.id = { [Op.in]: pipelineIds };
      }
      if (listMatchId) {
        condition = {
          [Op.and]: [condition, { id: { [Op.in]: listMatchId } }],
        };
      }

      const sortOrder = sortField?.order === SORT_ORDER.DESC ? "DESC" : "ASC";
      const totalDataAwait = PipelineModel.count({ where: condition });
      let order: any[] = [];
      if (sortField?.field) {
        order = [[sortField?.field, sortOrder]];
        if (sortField?.field !== "updateAt") {
          order.push(["updateAt", sortOrder]);
        }
      }
      const listDataAwait = PipelineModel.findAll({
        order,
        limit: pageSize,
        offset: (page - 1) * pageSize,
        where: condition,
        include: [
          {
            model: PipelineStepModel,
            required: false,
            include: [
              { model: WorkflowModel, required: false, as: "workflow" },
            ],
          },
          {
            model: CampaignModel,
            required: false,
            attributes: ["id", "name", "note"],
            through: { attributes: [] },
          },
        ],
        raw: false,
      });

      const [totalData, listData]: any = await Promise.all([
        totalDataAwait,
        listDataAwait,
      ]);
      const totalPage = Math.ceil(totalData / Number(pageSize));
      let listPipeline = listData?.map((item: Model<any, any>) =>
        formatPipeline(item),
      );
      listPipeline = await this.enrichPipelines(listPipeline);

      return [
        { data: listPipeline, totalData, page, pageSize, totalPage },
        null,
      ];
    } catch (err: any) {
      logEveryWhere({ message: `getListPipeline() error: ${err?.message}` });
      return [null, err];
    }
  };

  getOnePipeline = async (
    id: number,
  ): Promise<[IPipeline | null, Error | null]> => {
    try {
      const data = await PipelineModel.findOne({
        where: { id },
        include: [
          {
            model: PipelineStepModel,
            required: false,
            include: [
              { model: WorkflowModel, required: false, as: "workflow" },
            ],
          },
          {
            model: CampaignModel,
            required: false,
            attributes: ["id", "name", "note"],
            through: { attributes: [] },
          },
        ],
        raw: false,
      });

      if (!data) {
        return [null, null];
      }

      const [pipeline] = await this.enrichPipelines([formatPipeline(data)]);
      return [pipeline, null];
    } catch (err: any) {
      logEveryWhere({ message: `getOnePipeline() error: ${err?.message}` });
      return [null, err];
    }
  };

  createPipeline = async (
    pipeline: any,
  ): Promise<[IPipeline | null, Error | null]> => {
    try {
      const { listStep = [], ...pipelineData } = pipeline;

      const pipelineId = await db.transaction(async (transaction) => {
        const createdPipeline: any = await PipelineModel.create(
          {
            ...pipelineData,
            createAt: new Date().getTime(),
            updateAt: new Date().getTime(),
          },
          { raw: false, transaction },
        );

        for (let i = 0; i < listStep.length; i++) {
          const stepErr = await pipelineStepDB.createStep(
            { ...listStep[i], order: i, pipelineId: createdPipeline?.id },
            transaction,
          );
          if (stepErr) {
            throw stepErr;
          }
        }
        return createdPipeline?.id;
      });

      const [pipelineInfo] = await this.getOnePipeline(pipelineId);
      return [pipelineInfo, null];
    } catch (err: any) {
      logEveryWhere({ message: `createPipeline() error: ${err?.message}` });
      return [null, err];
    }
  };

  updatePipeline = async (
    pipeline: IPipeline,
  ): Promise<[IPipeline | null, Error | null]> => {
    try {
      const { listStep = [], ...pipelineData } = pipeline;
      const updatePipelineData = {
        ...pipelineData,
        updateAt: new Date().getTime(),
      };

      const listStepToUpdate: IPipelineStep[] = [];
      const listNewStep: IPipelineStep[] = [];
      listStep.forEach((step, index) => {
        const newStep = { ...step, order: index, pipelineId: pipeline?.id! };
        if (step?.id) {
          listStepToUpdate.push(newStep);
        } else {
          listNewStep.push(newStep);
        }
      });

      let listStepToDelete: number[] = [];
      if (listStep.length > 0) {
        const [existedPipeline, existedErr] = await this.getOnePipeline(
          pipeline?.id!,
        );
        if (existedErr) {
          throw existedErr;
        }
        const listExistedId = (existedPipeline?.listStep || []).map(
          (step) => step?.id!,
        );
        listStepToDelete = _.difference(
          listExistedId,
          listStepToUpdate.map((step) => step?.id!),
        );
      }

      await db.transaction(async (transaction) => {
        await PipelineModel.update(_.omit(updatePipelineData, ["id"]), {
          where: { id: pipeline?.id },
          transaction,
        });

        if (listStepToDelete.length > 0) {
          const deleteErr = await pipelineStepDB.deleteStep(
            { id: { [Op.in]: listStepToDelete } },
            transaction,
          );
          if (deleteErr) {
            throw deleteErr;
          }
        }
        for (const step of listNewStep) {
          const createErr = await pipelineStepDB.createStep(step, transaction);
          if (createErr) {
            throw createErr;
          }
        }
        for (const step of listStepToUpdate) {
          const updateErr = await pipelineStepDB.updateStep(step, transaction);
          if (updateErr) {
            throw updateErr;
          }
        }
      });

      const [pipelineInfo] = await this.getOnePipeline(pipelineData?.id!);
      return [pipelineInfo, null];
    } catch (err: any) {
      logEveryWhere({ message: `updatePipeline() error: ${err?.message}` });
      return [null, err];
    }
  };

  deletePipeline = async (listId: number[]): Promise<Error | null> => {
    try {
      let listPipeline: any[] = await PipelineModel.findAll({
        where: { id: listId },
        include: [{ model: PipelineStepModel, required: false }],
        raw: false,
      });
      listPipeline = listPipeline?.map((data: any) => formatPipeline(data));
      const listStepId: number[] = [];
      listPipeline?.forEach((pipeline: IPipeline) => {
        (pipeline?.listStep || []).forEach((job) => {
          listStepId.push(job?.id!);
        });
      });

      await PipelineModel.destroy({ where: { id: listId } });

      const err = await pipelineStepDB.deleteStep({ id: listStepId });
      if (err) {
        return err;
      }

      return null;
    } catch (err: any) {
      logEveryWhere({ message: `deletePipeline() error: ${err?.message}` });
      return err;
    }
  };

  duplicatePipeline = async (
    id: number,
  ): Promise<[IPipeline | null, Error | null]> => {
    try {
      const [existedPipeline] = await this.getOnePipeline(id);
      if (!existedPipeline) {
        return [null, new Error("Pipeline not found")];
      }

      return await this.createPipeline({
        name: `${existedPipeline.name} (copy)`,
        note: existedPipeline.note,
        listStep: (existedPipeline.listStep || []).map((job) =>
          _.omit(job, [
            "id",
            "pipeline",
            "workflow",
            "lastLog",
            "hasEncryptKey",
          ]),
        ),
      });
    } catch (err: any) {
      logEveryWhere({ message: `duplicatePipeline() error: ${err?.message}` });
      return [null, err];
    }
  };

  resetRunning = async (): Promise<void> => {
    try {
      await PipelineModel.update(
        { isRunning: false },
        { where: { isRunning: true } },
      );
    } catch (err: any) {
      logEveryWhere({ message: `resetRunning() error: ${err?.message}` });
    }
  };

  setIsRunning = async (
    pipelineId: number,
    isRunning: boolean,
  ): Promise<void> => {
    try {
      await PipelineModel.update({ isRunning }, { where: { id: pipelineId } });
    } catch (err: any) {
      logEveryWhere({ message: `setIsRunning() error: ${err?.message}` });
    }
  };

  setLastStartedAt = async (
    pipelineId: number,
    timestamp: number,
  ): Promise<void> => {
    try {
      await PipelineModel.update(
        { lastStartedAt: timestamp, updateAt: timestamp },
        { where: { id: pipelineId } },
      );
    } catch (err: any) {
      logEveryWhere({ message: `setLastStartedAt() error: ${err?.message}` });
    }
  };
}

const pipelineDB = new PipelineDB();
export { pipelineDB };
