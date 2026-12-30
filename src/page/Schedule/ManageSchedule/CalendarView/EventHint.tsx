import dayjs from "dayjs";
import { useTranslation } from "@/hook";
import { formatDurationBetween } from "@/service/util";
import { HintWrapper } from "./style";
import { getOutcomeText, ICalendarItem } from "./util";

type IProps = {
  item: ICalendarItem;
  start: Date | null;
};

// short text on hover, e.g. "Failed · 90 seconds". The click menu has the details
const EventHint = (props: IProps) => {
  const { item, start } = props;
  const { schedule, isPaused, isMany, runCount, outcome } = item;
  const { translate } = useTranslation();
  const { startedAt = 0, finishedAt = 0 } = outcome?.run || {};

  const listText: string[] = [];
  if (outcome) {
    listText.push(getOutcomeText(outcome, translate));
    if (finishedAt - startedAt >= 1000) {
      listText.push(formatDurationBetween(startedAt, finishedAt));
    }
  } else if (isPaused) {
    listText.push(translate("paused"));
  } else if (isMany) {
    listText.push(`${runCount} ${translate("agentAnalytic.runs")}`);
  } else if (dayjs(start).isAfter(dayjs())) {
    listText.push(dayjs(start).fromNow());
  }

  return (
    <HintWrapper>
      <div className="name">{schedule.name}</div>
      {listText.length > 0 && <div>{listText.join(" · ")}</div>}
    </HintWrapper>
  );
};

export default EventHint;
