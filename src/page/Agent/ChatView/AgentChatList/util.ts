import dayjs from "dayjs";

const WEEK_DAYS = 7;

export const formatMessengerTime = (timestamp: number): string => {
  const date = dayjs(timestamp);
  const now = dayjs();

  if (date.isSame(now, "day")) {
    return date.format("HH:mm");
  }

  if (now.diff(date, "day") < WEEK_DAYS) {
    return date.format("ddd");
  }

  return date.format("DD/MM/YY");
};
