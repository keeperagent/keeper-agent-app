import _ from "lodash";
import dayjs from "dayjs";
import cronstrue from "cronstrue";
import { CronExpressionParser } from "cron-parser";
import type { EventInput } from "@fullcalendar/core";
import { RUN_TEXT_KEY } from "@/component/RunResult";
import { SCHEDULE_REPEAT } from "@/electron/constant";
import { AgentScheduleStatus, ISchedule, IScheduleRun } from "@/electron/type";

const TILE_MINUTES = 25;

type IPlannedRun = {
  time: number;
  count: number; // 1, or all runs of the day when there are too many to show
};

// what really happened, empty for a run in the future
export type IRunOutcome = {
  status?: AgentScheduleStatus;
  run?: IScheduleRun; // only when the tile is one run
  successCount?: number; // only when the tile is many runs
  failedCount?: number;
};

export type ICalendarItem = {
  schedule: ISchedule;
  isPaused: boolean;
  isRunning: boolean;
  isMany: boolean; // one tile for all runs of the day
  runCount: number;
  outcome?: IRunOutcome;
};

type ITimedItem = Pick<ICalendarItem, "isMany" | "runCount" | "outcome"> & {
  time: number;
};

export type IEventOption = {
  rangeStart: Date;
  rangeEnd: Date;
  maxRunPerDay: number;
  hasTopRow: boolean; // week and day show the "288 runs" tiles above the hours
};

const getDayStart = (time: number): number =>
  new Date(time).setHours(0, 0, 0, 0);

export const getCronText = (cronExpr?: string | null): string => {
  if (!cronExpr) {
    return "";
  }
  try {
    return cronstrue.toString(cronExpr, { use24HourTimeFormat: true });
  } catch {
    return "";
  }
};

// e.g. "Failed", or "285 succeeded, 3 failed" for a whole day
export const getOutcomeText = (
  outcome: IRunOutcome,
  translate: (key: string) => string,
): string => {
  const { run, successCount = 0, failedCount = 0 } = outcome;
  if (run) {
    return translate(RUN_TEXT_KEY[run.status]);
  }
  const succeededText = translate("campaign.succeeded").toLowerCase();
  const failedText = translate("campaign.failed").toLowerCase();
  return `${successCount} ${succeededText}, ${failedCount} ${failedText}`;
};

/**
 * A tile is as high as one line of text, but it stays on its own day.
 * Example: 23:53 ends at 23:59, or its tile would cover two days
 */
const getEventTime = (time: number): Pick<EventInput, "start" | "end"> => {
  const lineEnd = dayjs(time).add(TILE_MINUTES, "minute");
  const endOfDay = dayjs(time).endOf("day");
  const end = lineEnd.isAfter(endOfDay) ? endOfDay : lineEnd;
  return { start: new Date(time), end: end.toDate() };
};

// "every day at 18:43" => "43 18 * * *", so all repeated schedules work the same way
const getCronExpr = (schedule: ISchedule): string => {
  const { cronExpr, startTime, repeat } = schedule;
  if (cronExpr || !startTime) {
    return cronExpr || "";
  }
  const mapDay: Record<string, string> = {
    [SCHEDULE_REPEAT.EVERY_DAY]: "*",
    [SCHEDULE_REPEAT.ODD_DAY]: "1-31/2",
    [SCHEDULE_REPEAT.EVEN_DAY]: "2-30/2",
  };
  const day = mapDay[repeat || ""];
  const time = dayjs(startTime);
  return day ? `${time.minute()} ${time.hour()} ${day} * *` : "";
};

/**
 * All runs of a schedule from today on. A schedule that runs too often gives one
 * item per day. Example: every 5 minutes => { time: 00:00, count: 288 }
 */
const getListCronRun = (
  cronExpr: string,
  startTime: number,
  option: IEventOption,
): IPlannedRun[] => {
  const listRun: IPlannedRun[] = [];

  try {
    const { hour, minute, second } =
      CronExpressionParser.parse(cronExpr).fields;
    const runPerDay =
      hour.values.length * minute.values.length * second.values.length;
    const isMany = runPerDay > option.maxRunPerDay;

    let day = dayjs(startTime).startOf("day");
    while (day.isBefore(option.rangeEnd)) {
      const listDate = CronExpressionParser.parse(cronExpr, {
        currentDate: day.subtract(1, "ms").toDate(), // keeps a run at 00:00
        endDate: day.endOf("day").toDate(),
      }).take(isMany ? 1 : runPerDay);
      listDate.forEach((date) =>
        listRun.push({ time: date.getTime(), count: isMany ? runPerDay : 1 }),
      );
      day = day.add(1, "day");
    }
  } catch {} // a cron text that is not valid has no runs

  return listRun;
};

// only the runs that are still to come, and the day tile of today
const getListPlannedRun = (
  schedule: ISchedule,
  option: IEventOption,
): IPlannedRun[] => {
  const now = Date.now();
  const rangeStart = option.rangeStart.getTime();
  const { startTime = 0 } = schedule;
  const cronExpr = getCronExpr(schedule);

  if (cronExpr) {
    const firstTime = schedule.cronExpr ? 0 : startTime;
    return getListCronRun(
      cronExpr,
      Math.max(rangeStart, now, firstTime),
      option,
    ).filter(({ time, count }) => count > 1 || time > now);
  }

  const isToCome =
    startTime > now &&
    startTime >= rangeStart &&
    startTime < option.rangeEnd.getTime();
  return isToCome ? [{ time: startTime, count: 1 }] : [];
};

// one tile for all runs of a day, e.g. "Check price · 285 runs"
const getDayItem = (
  listPlanned: IPlannedRun[],
  listRun: IScheduleRun[],
): ITimedItem => {
  const listTime = [
    ..._.map(listPlanned, "time"),
    ..._.map(listRun, "startedAt"),
  ];
  const time = Math.min(...listTime);
  const plannedCount = _.sumBy(listPlanned, "count");
  if (listRun.length === 0) {
    return { time, isMany: true, runCount: plannedCount };
  }

  const isDayOver = getDayStart(time) < getDayStart(Date.now());
  const statusCount = _.countBy(listRun, "status");
  const failedCount = statusCount[AgentScheduleStatus.ERROR] || 0;
  const successCount = statusCount[AgentScheduleStatus.SUCCESS] || 0;
  const realCount =
    listRun.length - (statusCount[AgentScheduleStatus.SKIPPED] || 0);
  let status: AgentScheduleStatus | undefined;
  if (failedCount > 0) {
    status = AgentScheduleStatus.ERROR;
  } else if (isDayOver && successCount > 0) {
    status = AgentScheduleStatus.SUCCESS;
  } else if (isDayOver && realCount > 0) {
    status = AgentScheduleStatus.INTERRUPTED;
  } else if (isDayOver) {
    status = AgentScheduleStatus.SKIPPED;
  }

  return {
    time,
    isMany: true,
    // today is not over, so it still shows the planned number
    runCount: Math.max(plannedCount, realCount),
    outcome: { status, successCount, failedCount },
  };
};

const getListSingleItem = (
  listPlanned: IPlannedRun[],
  listRun: IScheduleRun[],
): ITimedItem[] => [
  ...listRun.map((run) => ({
    time: run.startedAt,
    isMany: false,
    runCount: 1,
    outcome: { status: run.status, run },
  })),
  ...listPlanned.map(({ time }) => ({ time, isMany: false, runCount: 1 })),
];

/**
 * The past shows what really ran, the future shows the plan.
 * Example: 18:43 every day, now it is the 29th at 12:00
 * => 28th: succeeded, 29th and later: planned
 */
const getListItem = (
  schedule: ISchedule,
  listRun: IScheduleRun[],
  option: IEventOption,
): ITimedItem[] => {
  const mapPlanned = _.groupBy(
    getListPlannedRun(schedule, option),
    ({ time }) => getDayStart(time),
  );
  const mapRun = _.groupBy(listRun, (run) => getDayStart(run.startedAt));
  const listDay = _.union(Object.keys(mapPlanned), Object.keys(mapRun));

  return listDay.flatMap((day) => {
    const listDayPlanned = mapPlanned[day] || [];
    const listDayRun = mapRun[day] || [];
    const isMany =
      listDayRun.length > option.maxRunPerDay ||
      listDayPlanned.some((planned) => planned.count > 1);
    return isMany
      ? [getDayItem(listDayPlanned, listDayRun)]
      : getListSingleItem(listDayPlanned, listDayRun);
  });
};

export const generateCalendarEvents = (
  listSchedule: ISchedule[],
  runningScheduleIds: number[],
  isStopAllSchedule: boolean,
  listRun: IScheduleRun[],
  option: IEventOption,
): EventInput[] => {
  const mapRun = _.groupBy(listRun, "scheduleId");

  return listSchedule.flatMap((schedule) => {
    const listItem = getListItem(schedule, mapRun[schedule.id!] || [], option);
    return listItem.map(({ time, ...item }) => {
      const extendedProps: ICalendarItem = {
        ...item,
        schedule,
        isPaused: isStopAllSchedule || Boolean(schedule.isPaused),
        isRunning: runningScheduleIds.includes(schedule.id!),
      };
      return {
        id: `${schedule.id}-${time}`,
        title: schedule.name || "",
        ...getEventTime(time),
        allDay: item.isMany && option.hasTopRow,
        backgroundColor: "transparent", // the color is in EventTile
        borderColor: "transparent",
        display: "block",
        extendedProps,
      };
    });
  });
};
