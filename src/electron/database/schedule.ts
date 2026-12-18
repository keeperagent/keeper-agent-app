import { Op, Model, literal } from "sequelize";
import _ from "lodash";
import { CronExpressionParser } from "cron-parser";
import {
  IGetListResponse,
  IScheduleStep,
  ISchedule,
  ISorter,
  ScheduleStepTargetType,
} from "@/electron/type";
import { CampaignModel, ScheduleStepModel, ScheduleModel } from "./index";
import {
  SCHEDULE_REPEAT,
  SCHEDULE_REPEAT_PER_DAY,
  SORT_ORDER,
} from "@/electron/constant";
import { logEveryWhere } from "@/electron/service/util";
import {
  formatSchedule,
  formatDBResponse,
} from "@/electron/service/formatData";
import { toCronExpr } from "@/electron/schedule/util";
import { scheduleStepDB } from "./scheduleStep";
import { pipelineExecutionDB } from "./pipelineExecution";

const STEP_INCLUDE = [
  {
    model: ScheduleStepModel,
    as: "listStep",
    required: false,
    include: [{ model: CampaignModel, as: "campaign", required: false }],
  },
];

class ScheduleDB {
  private enrichSchedules = async (
    listSchedule: ISchedule[],
  ): Promise<ISchedule[]> => {
    for (const schedule of listSchedule) {
      schedule.listStep = await scheduleStepDB.enrichSteps(
        schedule.listStep || [],
      );
    }
    for (const schedule of listSchedule) {
      const cronExpr = schedule.cronExpr || toCronExpr(schedule);
      if (cronExpr) {
        schedule.nextRunAt = computeNextRunAt(cronExpr) || undefined;
      }
    }
    return listSchedule;
  };

  totalData = async (): Promise<[number | null, Error | null]> => {
    try {
      return [await ScheduleModel.count(), null];
    } catch (err: any) {
      return [null, err];
    }
  };

  getListSchedule = async (
    page: number,
    pageSize: number,
    searchText?: string,
    sortField?: ISorter,
    scheduleId?: number,
  ): Promise<[IGetListResponse<ISchedule> | null, Error | null]> => {
    try {
      let condition: any = {
        [Op.and]: searchText
          ? {
              [Op.or]: [
                { name: { [Op.like]: `%${searchText}%` } },
                { note: { [Op.like]: `%${searchText}%` } },
              ],
            }
          : {},
      };
      if (scheduleId && !isNaN(scheduleId)) {
        condition = { id: scheduleId };
      }

      const sortOrder = sortField?.order === SORT_ORDER.DESC ? "DESC" : "ASC";
      const totalDataAwait = ScheduleModel.count({ where: condition });
      let order: any[] = [];
      if (sortField?.field) {
        order = [[sortField?.field, sortOrder]];
        if (sortField?.field !== "updateAt") {
          order.push(["updateAt", sortOrder]);
        }
      }
      const listDataAwait = ScheduleModel.findAll({
        order,
        limit: pageSize,
        offset: (page - 1) * pageSize,
        where: condition,
        include: STEP_INCLUDE,
        raw: false,
      });

      // run in parallel
      const [totalData, listData]: any = await Promise.all([
        totalDataAwait,
        listDataAwait,
      ]);
      const totalPage = Math.ceil(totalData / Number(pageSize));
      let listSchedule = listData?.map((item: Model<any, any>) =>
        formatSchedule(item),
      );

      listSchedule = await this.enrichSchedules(listSchedule);

      const scheduleIds = listSchedule.map(
        (schedule: ISchedule) => schedule.id!,
      );
      const recentExecutionsMap =
        await pipelineExecutionDB.getRecentExecutionsBySchedule(scheduleIds);
      for (const schedule of listSchedule) {
        schedule.recentExecutions = recentExecutionsMap.get(schedule.id!) || [];
      }

      return [
        { data: listSchedule, totalData, page, pageSize, totalPage },
        null,
      ];
    } catch (err: any) {
      logEveryWhere({ message: `getListSchedule() error: ${err?.message}` });
      return [null, err];
    }
  };

  getOneSchedule = async (
    id: number,
  ): Promise<[ISchedule | null, Error | null]> => {
    try {
      const data = await ScheduleModel.findOne({
        where: { id },
        include: STEP_INCLUDE,
        raw: false,
      });

      if (!data) {
        return [null, null];
      }

      const [schedule] = await this.enrichSchedules([formatSchedule(data)]);
      return [schedule, null];
    } catch (err: any) {
      logEveryWhere({ message: `getOneSchedule() error: ${err?.message}` });
      return [null, err];
    }
  };

  createSchedule = async (
    schedule: any,
  ): Promise<[ISchedule | null, Error | null]> => {
    try {
      const { listStep = [], ...scheduleData } = schedule;

      const createdSchedule: any = await ScheduleModel.create(
        {
          ...scheduleData,
          isCompleted: false,
          createAt: new Date().getTime(),
          updateAt: new Date().getTime(),
        },
        { raw: false },
      );

      for (let i = 0; i < listStep.length; i++) {
        await scheduleStepDB.createStep({
          ...listStep[i],
          order: i,
          scheduleId: createdSchedule?.id,
        });
      }

      const [scheduleInfo] = await this.getOneSchedule(createdSchedule?.id);
      return [scheduleInfo, null];
    } catch (err: any) {
      logEveryWhere({ message: `createSchedule() error: ${err?.message}` });
      return [null, err];
    }
  };

  updateSchedule = async (
    schedule: ISchedule,
  ): Promise<[ISchedule | null, Error | null]> => {
    try {
      const { listStep = [], ...scheduleData } = schedule;
      const updateScheduleData = {
        ...scheduleData,
        updateAt: new Date().getTime(),
      };

      await ScheduleModel.update(_.omit(updateScheduleData, ["id"]), {
        where: { id: schedule?.id },
      });

      if (listStep?.length > 0) {
        const [existedSchedule] = await this.getOneSchedule(schedule?.id!);
        const listExistedStep = existedSchedule?.listStep || [];
        const listStepToUpdate: IScheduleStep[] = [];
        const listStepToDelete: number[] = [];
        const listNewStep: IScheduleStep[] = [];

        for (let i = 0; i < listStep.length; i++) {
          const scheduleStep = listStep[i];
          if (scheduleStep?.id) {
            listStepToUpdate.push({
              ...scheduleStep,
              order: i,
              scheduleId: schedule?.id!,
            });
          } else {
            listNewStep.push({ ...scheduleStep, order: i });
          }
        }

        for (let i = 0; i < listExistedStep?.length; i++) {
          const scheduleStep = listExistedStep[i];
          if (!listStepToUpdate.find((item) => item?.id === scheduleStep?.id)) {
            listStepToDelete.push(scheduleStep?.id!);
          }
        }

        if (listStepToDelete?.length > 0) {
          await scheduleStepDB.deleteStep({
            id: { [Op.in]: listStepToDelete },
          });
        }
        if (listNewStep?.length > 0) {
          await Promise.all(
            listNewStep.map((scheduleStep) =>
              scheduleStepDB.createStep({
                ...scheduleStep,
                scheduleId: schedule?.id!,
              }),
            ),
          );
        }
        if (listStepToUpdate?.length > 0) {
          await Promise.all(
            listStepToUpdate.map((scheduleStep) =>
              scheduleStepDB.updateStep(scheduleStep),
            ),
          );
        }
      }

      const [scheduleInfo] = await this.getOneSchedule(scheduleData?.id!);
      return [scheduleInfo, null];
    } catch (err: any) {
      logEveryWhere({ message: `updateSchedule() error: ${err?.message}` });
      return [null, err];
    }
  };

  deleteSchedule = async (listId: number[]): Promise<Error | null> => {
    try {
      await scheduleStepDB.deleteStep({ scheduleId: { [Op.in]: listId } });
      await ScheduleModel.destroy({ where: { id: listId } });
      return null;
    } catch (err: any) {
      logEveryWhere({ message: `deleteSchedule() error: ${err?.message}` });
      return err;
    }
  };

  getScheduleToRunMultipleTimesPerDay = async (): Promise<
    [ISchedule | null, Error | null]
  > => {
    try {
      const currentTime = new Date().getTime();
      const isEvenDay = new Date().getDate() % 2 === 0;
      const repeatCondition = isEvenDay
        ? SCHEDULE_REPEAT.EVEN_DAY
        : SCHEDULE_REPEAT.ODD_DAY;
      const data = await ScheduleModel.findOne({
        where: {
          [Op.and]: [
            literal(
              `(Schedule.lastEndTime + Schedule.durationBetweenRun * 60000) < ${currentTime}`,
            ),
            { isActive: true },
            { isRunning: false },
            { isPaused: false },
            { repeatPerDay: SCHEDULE_REPEAT_PER_DAY.MANY_TIME_PER_DAY },
            {
              [Op.or]: [
                { repeat: { [Op.eq]: SCHEDULE_REPEAT.EVERY_DAY } },
                { repeat: { [Op.eq]: repeatCondition } },
              ],
            },
          ],
        },
        order: [
          [
            literal(
              "(Schedule.lastEndTime + Schedule.durationBetweenRun * 60000)",
            ),
            "ASC",
          ],
        ],
        attributes: ["id"],
        raw: true,
      });
      if (!data) {
        return [null, null];
      }

      const [schedule] = await this.getOneSchedule((data as any)?.id);
      return [schedule, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getScheduleToRunMultipleTimesPerDay() error: ${err?.message}`,
      });
      return [null, err];
    }
  };

  private isDerivedCronCondition = () => ({
    cronExpr: { [Op.is]: null },
  });

  private cronDrivenScheduleCondition = () => ({
    [Op.or]: [
      { cronExpr: { [Op.not]: null } },
      {
        [Op.and]: [
          this.isDerivedCronCondition(),
          {
            [Op.or]: [
              { repeat: SCHEDULE_REPEAT.NO_REPEAT },
              { repeatPerDay: SCHEDULE_REPEAT_PER_DAY.ONCE_PER_DAY },
            ],
          },
        ],
      },
    ],
  });

  getCronDrivenSchedulesToRegister = async (): Promise<
    [ISchedule[] | null, Error | null]
  > => {
    try {
      const listData = await ScheduleModel.findAll({
        where: {
          isActive: true,
          isPaused: false,
          ...this.cronDrivenScheduleCondition(),
        },
        include: STEP_INCLUDE,
        raw: false,
      });
      const listSchedule = listData?.map((item: Model<any, any>) =>
        formatSchedule(item),
      );
      return [listSchedule, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getCronDrivenSchedulesToRegister() error: ${err?.message}`,
      });
      return [null, err];
    }
  };

  getRunningSchedulesToResume = async (): Promise<
    [ISchedule[] | null, Error | null]
  > => {
    try {
      const listData = await ScheduleModel.findAll({
        where: {
          isRunning: true,
          isActive: true,
          isPaused: false,
          [Op.or]: [
            this.cronDrivenScheduleCondition(),
            {
              ...this.isDerivedCronCondition(),
              repeatPerDay: SCHEDULE_REPEAT_PER_DAY.MANY_TIME_PER_DAY,
            },
          ],
        },
        include: STEP_INCLUDE,
        raw: false,
      });
      const listSchedule = listData?.map((item: Model<any, any>) =>
        formatSchedule(item),
      );
      return [listSchedule, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getRunningSchedulesToResume() error: ${err?.message}`,
      });
      return [null, err];
    }
  };

  setIsRunning = async (
    scheduleId: number,
    isRunning: boolean,
    lastEndTime?: number,
  ): Promise<void> => {
    try {
      await ScheduleModel.update(
        lastEndTime === undefined ? { isRunning } : { isRunning, lastEndTime },
        { where: { id: scheduleId } },
      );
    } catch (err: any) {
      logEveryWhere({ message: `setIsRunning() error: ${err?.message}` });
    }
  };

  setLastStartedAt = async (
    scheduleId: number,
    timestamp: number,
  ): Promise<void> => {
    try {
      await ScheduleModel.update(
        { lastStartedAt: timestamp, updateAt: timestamp },
        { where: { id: scheduleId } },
      );
    } catch (err: any) {
      logEveryWhere({ message: `setLastStartedAt() error: ${err?.message}` });
    }
  };

  getListScheduleByPipelineId = async (
    listPipelineId: number[],
  ): Promise<[{ pipelineId: number; schedule: ISchedule }[], Error | null]> => {
    try {
      if (!listPipelineId?.length) {
        return [[], null];
      }

      const listStepData: any[] = await ScheduleStepModel.findAll({
        where: {
          targetType: ScheduleStepTargetType.PIPELINE,
          targetId: { [Op.in]: listPipelineId },
        },
        include: [{ model: ScheduleModel, as: "schedule", required: true }],
        raw: false,
      });

      const listResult = listStepData.map((stepData) => {
        const scheduleStep = formatDBResponse(stepData);
        return {
          pipelineId: scheduleStep.targetId,
          schedule: formatSchedule(scheduleStep.schedule),
        };
      });
      return [listResult, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getListScheduleByPipelineId() error: ${err?.message}`,
      });
      return [[], err];
    }
  };
}

const computeNextRunAt = (cronExpr: string): number | null => {
  try {
    return CronExpressionParser.parse(cronExpr).next().getTime();
  } catch {
    return null;
  }
};

const scheduleDB = new ScheduleDB();
export { scheduleDB };
