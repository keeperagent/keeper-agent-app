import dayjs from "dayjs";
import _ from "lodash";
import { IRunDay } from "@/electron/type";
import { useTranslation } from "@/hook";

type IProps = {
  listDay: IRunDay[];
};

export const countRun = (listDay: IRunDay[]): number =>
  _.sumBy(listDay, (day) => day.success + day.failed);

// one bar per day with passed and failed runs, then the pass rate, e.g. "89% passed"
const RunBars = (props: IProps) => {
  const { listDay } = props;
  const { translate } = useTranslation();
  const runTotal = countRun(listDay);
  const maxDayTotal = Math.max(
    1,
    ...listDay.map((day) => day.success + day.failed),
  );

  if (runTotal === 0) {
    return null;
  }

  return (
    <div className="chart-row">
      <div className="bars">
        {listDay.map((day) => (
          <div
            key={day.date}
            className="bar"
            title={`${dayjs(day.date).format("DD/MM")}: ${day.success} ${translate("workflow.stats.passed")}, ${day.failed} ${translate("workflow.stats.failed")}`}
          >
            {day.failed > 0 && (
              <span
                className="failed"
                style={{ height: `${(day.failed / maxDayTotal) * 100}%` }}
              />
            )}
            {day.success > 0 && (
              <span
                className="success"
                style={{ height: `${(day.success / maxDayTotal) * 100}%` }}
              />
            )}
            {day.success + day.failed === 0 && <span className="empty-bar" />}
          </div>
        ))}
      </div>

      <span className="rate">
        {Math.floor((_.sumBy(listDay, "success") / runTotal) * 100)}%{" "}
        {translate("workflow.stats.passed")}
      </span>
    </div>
  );
};

export default RunBars;
