import { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import _ from "lodash";
import { AnimatedNumber } from "@/component";
import DayBars from "@/component/StatCards/DayBars";
import RunningTime from "@/component/RunResult/RunningTime";
import RunBars, { countRun } from "@/component/StatCards/RunBars";
import { ChainBar, ChainSummary } from "@/component/StatCards/WalletChain";
import { USD_FORMAT, formatUsd } from "@/component/StatCards/util";
import { useTranslation } from "@/hook";
import { IDashboardStats } from "@/electron/type";
import Countdown from "./Countdown";
import { Wrapper } from "./style";

type IStatItemProps = {
  label: ReactNode;
  extra?: ReactNode; // small text on the right of the label
  children: ReactNode;
};

const StatItem = (props: IStatItemProps) => {
  const { label, extra, children } = props;

  return (
    <div className="item">
      <div className="label">
        <span>{label}</span>
        {extra && <span>{extra}</span>}
      </div>
      {children}
    </div>
  );
};

type IProps = {
  data: IDashboardStats | null;
};

const DashboardStats = (props: IProps) => {
  const { data } = props;
  const { translate } = useTranslation();
  const navigate = useNavigate();

  const [listWaiting, listActive] = _.partition(
    data?.listRunning || [],
    "isWaiting",
  );
  const longestRun = listActive[0]; // the backend sorts them by start time

  const activePipelineCount = _.filter(
    listActive,
    "pipelineExecutionId",
  ).length;

  const listDay = data?.listDay || [];
  const runTotal = countRun(listDay);
  const pipelineRunCount = data?.pipelineRunCount || 0;

  const pausedCount = data?.pausedCount || 0;
  const nextSchedule = data?.isScheduleStopped ? null : data?.nextSchedule;

  const walletActivity = data?.walletActivity;
  const totalSwap = walletActivity?.totalSwap || 0;
  const totalTransfer = walletActivity?.totalTransfer || 0;
  const volume = walletActivity?.volume || 0;

  const totalWallet = data?.walletCount?.totalWallet || 0;
  const listChain = data?.walletCount?.listChain || [];

  // e.g. "1 pipeline · 2 workflows", a type with 0 is not shown
  const getTypeText = (
    pipelineCount: number,
    workflowCount: number,
  ): string => {
    const listText: string[] = [];
    if (pipelineCount > 0) {
      const unit = translate(
        pipelineCount === 1 ? "home.stats.pipeline" : "home.stats.pipelines",
      );
      listText.push(`${pipelineCount.toLocaleString()} ${unit}`);
    }
    if (workflowCount > 0) {
      const unit = translate(
        workflowCount === 1 ? "home.stats.workflow" : "home.stats.workflows",
      );
      listText.push(`${workflowCount.toLocaleString()} ${unit}`);
    }
    return listText.join(" · ");
  };

  const onOpenRunning = () => {
    if (longestRun?.pipelineExecutionId) {
      navigate(
        `/dashboard/pipeline?mode=HISTORY&executionId=${longestRun.pipelineExecutionId}`,
      );
      return;
    }
    navigate(`/dashboard/workflow?workflowId=${longestRun?.workflowId}`);
  };

  return (
    <Wrapper>
      <StatItem label={translate("wallet.stats.totalWallets")}>
        <div className="value">
          <AnimatedNumber value={totalWallet} />
          {totalWallet > 0 && <ChainBar listChain={listChain} />}
        </div>
        {totalWallet > 0 && <ChainSummary listChain={listChain} />}
      </StatItem>

      <StatItem label={translate("wallet.stats.volume")}>
        <div className="value">
          <AnimatedNumber value={volume} format={USD_FORMAT} />
          {volume > 0 && (
            <DayBars
              listDay={(walletActivity?.listDay || []).map((day) => ({
                date: day.date,
                value: day.volume,
              }))}
              formatValue={formatUsd}
            />
          )}
        </div>
        <div className="detail">
          {totalSwap + totalTransfer > 0
            ? `${totalSwap.toLocaleString()} ${translate("wallet.stats.swaps")} · ${totalTransfer.toLocaleString()} ${translate("wallet.stats.transfers")}`
            : translate("home.stats.noActivity")}
        </div>
      </StatItem>

      <StatItem
        label={
          <span>
            {translate("workflow.stats.running")}
            {listActive.length > 0 && <i className="live" />}
          </span>
        }
        extra={
          listWaiting.length > 0 &&
          `${listWaiting.length} ${translate("workflow.stats.waiting")}`
        }
      >
        <div className="value">
          <AnimatedNumber value={listActive.length} />
          <span className="type-count">
            {getTypeText(
              activePipelineCount,
              listActive.length - activePipelineCount,
            )}
          </span>
        </div>

        {longestRun && (
          <button
            type="button"
            className="detail link longest-run"
            title={longestRun.name}
            onClick={onOpenRunning}
          >
            <span className="run-name">{longestRun.name}</span>
            <span>
              · <RunningTime startedAt={longestRun.startedAt} />
            </span>
          </button>
        )}
      </StatItem>

      <StatItem label={translate("home.stats.runs")}>
        <div className="value">
          <AnimatedNumber value={runTotal} />
          <span className="type-count">
            {getTypeText(pipelineRunCount, runTotal - pipelineRunCount)}
          </span>
        </div>

        <RunBars listDay={listDay} />
        {runTotal === 0 && (
          <div className="detail">{translate("home.stats.noRun")}</div>
        )}
      </StatItem>

      <StatItem
        label={translate("home.stats.nextSchedule")}
        extra={
          pausedCount > 0 &&
          translate("schedule.stats.pausedCount").replace(
            "{count}",
            String(pausedCount),
          )
        }
      >
        {nextSchedule ? (
          <div className="value">
            <Countdown endAt={nextSchedule.runAt} />
          </div>
        ) : (
          <div className="value empty">
            {translate(
              data?.isScheduleStopped
                ? "workflow.stats.scheduleStopped"
                : "workflow.stats.noSchedule",
            )}
          </div>
        )}

        {nextSchedule && (
          <button
            type="button"
            className="detail link"
            title={nextSchedule.scheduleName}
            onClick={() =>
              navigate(
                `/dashboard/schedule?scheduleId=${nextSchedule.scheduleId}`,
              )
            }
          >
            {nextSchedule.scheduleName}
          </button>
        )}
      </StatItem>
    </Wrapper>
  );
};

export default DashboardStats;
