import { Op, Model, literal } from "sequelize";
import _ from "lodash";
import { CronExpressionParser } from "cron-parser";
import {
  IGetListResponse,
  IScheduleStep,
  ISchedule,
  INextRun,
  INextSchedule,
  IRunningSchedule,
  ISorter,
  ScheduleStepTargetType,
} from "@/electron/type";
import {
  CampaignModel,
  PipelineModel,
  ScheduleStepModel,
  ScheduleModel,
  WorkflowModel,
} from "./index";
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
    const recentRunMap =
      await pipelineExecutionDB.getRecentExecutionsBySchedule(
        listSchedule.map((schedule) => schedule.id!),
      );
    for (const schedule of listSchedule) {
      // a schedule that is not active never runs
      schedule.nextRunAt =
        (schedule.isActive && getScheduleRunAt(schedule)) || undefined;
      schedule.recentExecutions = recentRunMap.get(schedule.id!) || [];
      schedule.lastRun = _.last(schedule.recentExecutions);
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

  private getPageIdsByNextRun = async (
    condition: any,
    sortOrder: string,
    page: number,
    pageSize: number,
  ): Promise<number[]> => {
    const listSchedule: any[] = await ScheduleModel.findAll({
      where: condition,
      raw: true,
    });
    const listNext = listSchedule.map((schedule) => ({
      id: schedule.id as number,
      runAt:
        schedule.isActive && !schedule.isPaused
          ? getScheduleRunAt(schedule)
          : null,
    }));
    const [listWithRun, listWithoutRun] = _.partition(listNext, (next) =>
      Boolean(next.runAt),
    );
    const listSorted = _.orderBy(
      listWithRun,
      ["runAt"],
      [sortOrder === "DESC" ? "desc" : "asc"],
    );

    return [...listSorted, ...listWithoutRun]
      .slice((page - 1) * pageSize, page * pageSize)
      .map((next) => next.id);
  };

  getAllScheduleId = async (): Promise<number[]> => {
    try {
      const listRow: any[] = await ScheduleModel.findAll({
        attributes: ["id"],
        raw: true,
      });
      return listRow.map((row) => row.id);
    } catch (err: any) {
      logEveryWhere({ message: `getAllScheduleId() error: ${err?.message}` });
      return [];
    }
  };

  getListSchedule = async (
    page: number,
    pageSize: number,
    searchText?: string,
    sortField?: ISorter,
    scheduleId?: number,
    listMatchId?: number[], // ids that match the status filter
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
      if (listMatchId) {
        condition = {
          [Op.and]: [condition, { id: { [Op.in]: listMatchId } }],
        };
      }

      const sortOrder = sortField?.order === SORT_ORDER.DESC ? "DESC" : "ASC";
      const totalDataAwait = ScheduleModel.count({ where: condition });
      let order: any[] = [];
      let listPageId: number[] | null = null;
      if (sortField?.field === "nextRunAt") {
        listPageId = await this.getPageIdsByNextRun(
          condition,
          sortOrder,
          page,
          pageSize,
        );
      } else if (sortField?.field) {
        order = [[sortField?.field, sortOrder]];
        if (sortField?.field !== "updateAt") {
          order.push(["updateAt", sortOrder]);
        }
      }
      const listDataAwait = ScheduleModel.findAll({
        order,
        limit: pageSize,
        offset: listPageId ? 0 : (page - 1) * pageSize,
        where: listPageId ? { id: { [Op.in]: listPageId } } : condition,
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
      if (listPageId) {
        listSchedule = _.sortBy(listSchedule, (schedule) =>
          listPageId.indexOf(schedule.id!),
        );
      }

      listSchedule = await this.enrichSchedules(listSchedule);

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

  getScheduleToRunMultipleTimesPerDay = async (
    excludeIds: number[] = [],
  ): Promise<[ISchedule | null, Error | null]> => {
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
            { id: { [Op.notIn]: excludeIds } },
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

  // lastEndTime is set too: otherwise a schedule that runs many times per day
  resetRunning = async (): Promise<void> => {
    try {
      await ScheduleModel.update(
        { isRunning: false, lastEndTime: Date.now() },
        { where: { isRunning: true } },
      );
    } catch (err: any) {
      logEveryWhere({ message: `resetRunning() error: ${err?.message}` });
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

  // the schedule that will start a workflow or a pipeline first, null when there is none
  getNextRun = async (
    targetType: ScheduleStepTargetType,
  ): Promise<[INextRun | null, Error | null]> => {
    try {
      const listSchedule: any[] = await ScheduleModel.findAll({
        where: { isActive: true, isPaused: { [Op.not]: true } },
        raw: true,
      });
      const listStep: any[] = await ScheduleStepModel.findAll({
        where: {
          scheduleId: { [Op.in]: listSchedule.map((schedule) => schedule.id) },
          targetType,
          isEnabled: true,
        },
        order: [["order", "ASC"]],
        raw: true,
      });
      const targetQuery = {
        where: { id: { [Op.in]: listStep.map((step) => step.targetId) } },
        attributes: ["id", "name"],
        raw: true,
      };
      const listTarget: any[] =
        targetType === ScheduleStepTargetType.PIPELINE
          ? await PipelineModel.findAll(targetQuery)
          : await WorkflowModel.findAll(targetQuery);

      let nextRun: INextRun | null = null;
      listSchedule.forEach((schedule) => {
        const target = listStep
          .filter((step) => step.scheduleId === schedule.id)
          .map((step) => listTarget.find((item) => item.id === step.targetId))
          .find(Boolean);
        if (!target) {
          return;
        }

        const runAt = getScheduleRunAt(schedule);
        if (runAt && (!nextRun || runAt < nextRun.runAt)) {
          nextRun = {
            runAt,
            targetId: target.id,
            targetName: target.name || "",
            scheduleId: schedule.id,
            scheduleName: schedule.name || "",
          };
        }
      });
      return [nextRun, null];
    } catch (err: any) {
      logEveryWhere({ message: `getNextRun() error: ${err?.message}` });
      return [null, err];
    }
  };

  getNextSchedule = async (): Promise<[INextSchedule | null, Error | null]> => {
    try {
      const [listSchedule, listStep]: any[][] = await Promise.all([
        ScheduleModel.findAll({
          where: { isActive: true, isPaused: { [Op.not]: true } },
          raw: true,
        }),
        ScheduleStepModel.findAll({
          where: { isEnabled: true },
          attributes: ["scheduleId"],
          raw: true,
        }),
      ]);

      const listNext: INextSchedule[] = [];
      listSchedule.forEach((schedule) => {
        const runAt = getScheduleRunAt(schedule);
        if (runAt && _.some(listStep, { scheduleId: schedule.id })) {
          listNext.push({
            runAt,
            scheduleId: schedule.id,
            scheduleName: schedule.name || "",
          });
        }
      });

      return [_.minBy(listNext, "runAt") || null, null];
    } catch (err: any) {
      logEveryWhere({ message: `getNextSchedule() error: ${err?.message}` });
      return [null, err];
    }
  };

  countPausedSchedule = async (): Promise<number> => {
    try {
      return await ScheduleModel.count({ where: { isPaused: true } });
    } catch (err: any) {
      logEveryWhere({
        message: `countPausedSchedule() error: ${err?.message}`,
      });
      return 0;
    }
  };

  getListRunningSchedule = async (
    listScheduleId: number[],
  ): Promise<Omit<IRunningSchedule, "isWaiting">[]> => {
    try {
      const listSchedule: any[] = await ScheduleModel.findAll({
        where: { id: { [Op.in]: listScheduleId } },
        attributes: ["id", "name", "lastStartedAt"],
        order: [["lastStartedAt", "ASC"]],
        raw: true,
      });

      return listSchedule.map((schedule) => ({
        scheduleId: schedule.id,
        scheduleName: schedule.name || "",
        startedAt: schedule.lastStartedAt || Date.now(),
      }));
    } catch (err: any) {
      logEveryWhere({
        message: `getListRunningSchedule() error: ${err?.message}`,
      });
      return [];
    }
  };
}

// the same rules as scheduleTrigger.ts, so the card shows what really runs
const getScheduleRunAt = (schedule: ISchedule): number | null => {
  const now = Date.now();
  const isRightDay = (time: number): boolean => {
    if (schedule.repeat === SCHEDULE_REPEAT.EVEN_DAY) {
      return new Date(time).getDate() % 2 === 0;
    }
    if (schedule.repeat === SCHEDULE_REPEAT.ODD_DAY) {
      return new Date(time).getDate() % 2 !== 0;
    }
    return true;
  };

  if (schedule.repeatPerDay === SCHEDULE_REPEAT_PER_DAY.MANY_TIME_PER_DAY) {
    const hasTiming =
      schedule.lastEndTime !== null && schedule.durationBetweenRun !== null;
    if (schedule.isRunning || !hasTiming) {
      return null;
    }
    let runAt = Math.max(
      now,
      (schedule.lastEndTime || 0) + (schedule.durationBetweenRun || 0) * 60000,
    );
    // wrong day: wait for the next midnight, two days at most
    for (let index = 0; index < 3 && !isRightDay(runAt); index++) {
      runAt = new Date(runAt).setHours(24, 0, 0, 0);
    }
    return runAt;
  }

  if (schedule.cronExpr) {
    return computeNextRunAt(schedule.cronExpr);
  }

  if (schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT) {
    const startTime = schedule.startTime || 0;
    if (schedule.isCompleted || startTime < now) {
      return null;
    }
    return startTime;
  }

  const cronExpr = toCronExpr(schedule);
  if (!cronExpr) {
    return null;
  }
  try {
    const interval = CronExpressionParser.parse(cronExpr);
    let runAt = interval.next().getTime();
    for (let index = 0; index < 3 && !isRightDay(runAt); index++) {
      runAt = interval.next().getTime();
    }
    return runAt;
  } catch {
    return null;
  }
};

const computeNextRunAt = (cronExpr: string): number | null => {
  try {
    return CronExpressionParser.parse(cronExpr).next().getTime();
  } catch {
    return null;
  }
};

const scheduleDB = new ScheduleDB();
export { scheduleDB };
