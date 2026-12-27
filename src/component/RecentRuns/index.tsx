import { Tooltip } from "antd";
import { RUN_TEXT_KEY } from "@/component/RunResult";
import { EMPTY_STRING } from "@/config/constant";
import { IPipelineExecution } from "@/electron/type";
import { useTranslation } from "@/hook";
import { formatDurationBetween, formatTimeToDate } from "@/service/util";
import { RecentRunsWrapper, RunTooltipWrapper } from "./style";

type IProps = {
  listExecution: IPipelineExecution[]; // oldest first
  onClick: () => void;
};

// one small square per run, the newest one on the right
const RecentRuns = (props: IProps) => {
  const { listExecution, onClick } = props;
  const { translate } = useTranslation();

  if (listExecution.length === 0) {
    return (
      <RecentRunsWrapper className="empty">{EMPTY_STRING}</RecentRunsWrapper>
    );
  }

  // e.g. ["Failed", "Started: 2026-12-27 08:00:00", "Took: 11 minutes"]
  const getListText = (execution: IPipelineExecution): string[] => {
    const { status = "", startedAt, finishedAt } = execution;
    const listText = [translate(RUN_TEXT_KEY[status])];
    if (startedAt) {
      listText.push(
        `${translate("pipeline.runStarted")}: ${formatTimeToDate(startedAt)}`,
      );
    }
    if (startedAt && finishedAt && finishedAt > startedAt) {
      listText.push(
        `${translate("pipeline.runTook")}: ${formatDurationBetween(startedAt, finishedAt)}`,
      );
    }
    return listText;
  };

  const renderTooltip = (execution: IPipelineExecution) => {
    const [statusText, ...listDetail] = getListText(execution);
    return (
      <RunTooltipWrapper>
        <div className="status">
          <span className={`run ${execution.status}`} />
          {statusText}
        </div>
        {listDetail.map((detail) => (
          <div key={detail}>{detail}</div>
        ))}
      </RunTooltipWrapper>
    );
  };

  return (
    <RecentRunsWrapper>
      {listExecution.map((execution) => (
        <Tooltip
          key={execution.id}
          title={renderTooltip(execution)}
          styles={{ root: { maxWidth: "none" } }}
        >
          <button
            type="button"
            className={`run ${execution.status}`}
            aria-label={getListText(execution).join(", ")}
            onClick={onClick}
          />
        </Tooltip>
      ))}
    </RecentRunsWrapper>
  );
};

export default RecentRuns;
