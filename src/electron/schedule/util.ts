import { ISchedule } from "@/electron/type";
import { SCHEDULE_REPEAT, SCHEDULE_REPEAT_PER_DAY } from "@/electron/constant";

export const toCronExpr = (schedule: ISchedule): string | null => {
  if (schedule.repeatPerDay === SCHEDULE_REPEAT_PER_DAY.MANY_TIME_PER_DAY) {
    return null;
  }

  const startTime = new Date(schedule.startTime || 0);
  const minute = startTime.getMinutes();
  const hour = startTime.getHours();

  if (schedule.repeat === SCHEDULE_REPEAT.NO_REPEAT) {
    const dayOfMonth = startTime.getDate();
    const month = startTime.getMonth() + 1;
    return `${minute} ${hour} ${dayOfMonth} ${month} *`;
  }

  return `${minute} ${hour} * * *`;
};

export const shouldRunToday = (repeat: string | undefined): boolean => {
  if (repeat === SCHEDULE_REPEAT.EVERY_DAY) {
    return true;
  }

  const isEvenDay = new Date().getDate() % 2 === 0;
  const expectedRepeat = isEvenDay
    ? SCHEDULE_REPEAT.EVEN_DAY
    : SCHEDULE_REPEAT.ODD_DAY;
  return repeat === expectedRepeat;
};
