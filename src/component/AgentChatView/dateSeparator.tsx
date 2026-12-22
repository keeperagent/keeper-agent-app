import dayjs from "dayjs";
import type { DisplayMessage } from "./util";

// Date separators for a chat list ("Today", "Yesterday", a date)

const getDayKey = (date?: Date): string =>
  date ? dayjs(date).format("YYYY-MM-DD") : "";

// "Today", "Yesterday", else the date (with the year when not this year)
const getDayLabel = (date: Date, translate: (key: string) => string) => {
  const day = dayjs(date);
  const today = dayjs();
  if (day.isSame(today, "day")) {
    return translate("agent.chat.today");
  }
  if (day.isSame(today.subtract(1, "day"), "day")) {
    return translate("agent.chat.yesterday");
  }
  if (day.isSame(today, "year")) {
    return day.format("ddd, D MMM");
  }
  return day.format("D MMM YYYY");
};

// the empty-chat placeholder, a plan review and a message without a time get no separator
const hasDateSeparator = (message: DisplayMessage) =>
  !message.isPlaceholder && !message.planReview && Boolean(message.timestamp);

// tracks the day across a render: returns a separator before the first
// message of each day, else null
const createDateSeparatorTracker = (translate: (key: string) => string) => {
  let previousDayKey = "";

  const getDateSeparator = (message: DisplayMessage) => {
    if (!hasDateSeparator(message)) {
      return null;
    }
    const dayKey = getDayKey(message.timestamp);
    if (dayKey === previousDayKey) {
      return null;
    }
    previousDayKey = dayKey;
    return (
      <div className="date-separator">
        <span>{getDayLabel(message.timestamp as Date, translate)}</span>
      </div>
    );
  };

  return getDateSeparator;
};

export { createDateSeparatorTracker };
