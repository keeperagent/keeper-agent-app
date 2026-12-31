import { useState, useEffect, useMemo, Fragment } from "react";
import { connect } from "react-redux";
import { Segmented, Tooltip } from "antd";
import ReactECharts from "echarts-for-react";
import { CHART_THEME } from "@/config/chart";
import _ from "lodash";
import dayjs from "dayjs";
import { RootState } from "@/redux/store";
import { actSetAnalyticPeriod } from "@/redux/agent";
import { AnimatedNumber } from "@/component";
import { QuestionIcon } from "@/component/Icon";
import { useGetAgentAnalytics } from "@/hook/agentTask";
import { useTranslation } from "@/hook";
import RealtimeIndicator from "@/component/RealtimeIndicator";
import { formatTime } from "@/service/util";
import { Wrapper, StatStrip, ChartGrid, ChartBox, HeatLegend } from "./style";
import AgentDonut from "./AgentDonut";
import AnalyticSkeleton from "./AnalyticSkeleton";
import ToolFlow from "./ToolFlow";
import { buildTheme, getHeatHoverColor, getListAgentSlice } from "./util";

const PERIODS = [
  { label: "7D", value: 7 },
  { label: "30D", value: 30 },
  { label: "90D", value: 90 },
];

const formatDuration = (ms: number): string => {
  if (ms === 0) {
    return "—";
  }
  if (ms < 1000) {
    return `${ms}ms`;
  }
  if (ms < 60000) {
    return `${Math.round(ms / 1000)}s`;
  }
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.round((ms % 60000) / 1000);
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, index) => `${index}h`);

type OwnProps = {
  showToolbar?: boolean;
  showStatStrip?: boolean;
  defaultPeriod?: number;
};

type Props = OwnProps & {
  isLightMode: boolean;
  savedAnalyticPeriod: number | null;
  actSetAnalyticPeriod: (payload: number) => void;
};

const AgentAnalytic = ({
  isLightMode,
  savedAnalyticPeriod,
  actSetAnalyticPeriod,
  showToolbar = false,
  showStatStrip = false,
  defaultPeriod = 7,
}: Props) => {
  const { translate, locale } = useTranslation();
  const activePeriod = (showToolbar && savedAnalyticPeriod) || defaultPeriod;
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [, setTick] = useState(0);
  const { analytics, isLoaded, getAgentAnalytics } = useGetAgentAnalytics();

  useEffect(() => {
    getAgentAnalytics(activePeriod, showToolbar);
  }, [activePeriod, showToolbar]);

  useEffect(() => {
    setLastUpdatedAt(Date.now());
  }, [analytics]);

  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  const theme = useMemo(() => buildTheme(isLightMode), [isLightMode]);

  const stats = {
    totalDone: analytics?.totalDone || 0,
    totalFailed: analytics?.totalFailed || 0,
    avgDurationMs: analytics?.avgDurationMs || 0,
    pendingNow: analytics?.pendingNow || 0,
    inProgressNow: analytics?.inProgressNow || 0,
  };

  const finishedCount = stats.totalDone + stats.totalFailed;
  const successRate = Math.round((stats.totalDone / finishedCount) * 100);

  const listToolUse = useMemo(() => analytics?.listToolUse || [], [analytics]);
  const listSlice = useMemo(
    () =>
      getListAgentSlice(
        analytics?.listAgent || [],
        translate("agentAnalytic.others"),
      ),
    [analytics, locale],
  );

  const activityChartOptions = useMemo(() => {
    if (!analytics) {
      return { backgroundColor: "transparent" };
    }

    const categories = analytics.listDay.map((day) =>
      dayjs(day.date).format("M/D"),
    );
    const doneData = _.map(analytics.listDay, "done");
    const failedData = _.map(analytics.listDay, "failed");

    const axisBase = {
      axisLabel: { color: theme.text, fontSize: 11 },
      axisLine: { lineStyle: { color: theme.axis } },
      axisTick: { lineStyle: { color: theme.axis } },
      splitLine: { lineStyle: { color: theme.grid } },
    };

    return {
      backgroundColor: "transparent",
      grid: { top: 20, right: 10, bottom: 10, left: 35, containLabel: true },
      xAxis: { type: "category", data: categories, ...axisBase },
      yAxis: {
        type: "value",
        minInterval: 1,
        min: 0,
        name: "Tasks",
        nameLocation: "middle",
        nameGap: 35,
        nameTextStyle: { color: theme.text, fontSize: 12 },
        ...axisBase,
        splitLine: { lineStyle: { color: theme.grid, opacity: 0.3 } },
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: theme.tooltipBg,
        borderColor: theme.tooltipBorder,
        textStyle: { color: theme.text, fontSize: 12 },
      },
      legend: { show: false },
      series: [
        {
          name: translate("agentAnalytic.series.failed"),
          type: "line",
          data: failedData,
          smooth: true,
          lineStyle: { color: "#ff4d4f", width: 1 },
          itemStyle: { color: "#ff4d4f" },
          symbolSize: 5,
          showSymbol: false,
          emphasis: { focus: "series" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "#ff4d4f66" },
                { offset: 1, color: "#ff4d4f00" },
              ],
            },
          },
        },
        {
          name: translate("agentAnalytic.series.done"),
          type: "line",
          data: doneData,
          smooth: true,
          lineStyle: { color: "#52c41a", width: 1 },
          itemStyle: { color: "#52c41a" },
          symbolSize: 5,
          showSymbol: false,
          emphasis: { focus: "series" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "#52c41a66" },
                { offset: 1, color: "#52c41a00" },
              ],
            },
          },
        },
      ],
    };
  }, [analytics, theme, translate]);

  const peakHoursChartOptions = useMemo(() => {
    if (!analytics) {
      return { backgroundColor: "transparent" };
    }

    const mapHour = _.keyBy(
      analytics.listHour,
      ({ weekday, hour }) => `${weekday}_${hour}`,
    );
    // [hour, weekday, total, messages, agent runs]
    const fullGrid = _.flatMap(DAYS, (_day, weekday) =>
      HOURS.map((_hour, hour) => {
        const activity = mapHour[`${weekday}_${hour}`];
        return [hour, weekday, activity?.total || 0];
      }),
    );
    const maxHeatmapValue = Math.max(...fullGrid.map((item) => item[2]), 1);

    const axisBase = {
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { show: false },
    };

    return {
      backgroundColor: "transparent",
      grid: { top: 10, right: 10, bottom: 4, left: 10, containLabel: true },
      xAxis: {
        type: "category",
        data: HOURS,
        axisLabel: { color: theme.text, fontSize: 9, interval: 2 },
        ...axisBase,
      },
      yAxis: {
        type: "category",
        data: DAYS,
        inverse: true,
        axisLabel: { color: theme.text, fontSize: 11 },
        ...axisBase,
      },
      visualMap: {
        min: 0,
        max: maxHeatmapValue,
        dimension: 2, // color by the total
        show: false,
        range: [1, maxHeatmapValue],
        inRange: {
          color: [theme.heatLow, theme.heatHigh],
        },
        outOfRange: {
          color: theme.heatEmpty,
        },
      },
      tooltip: {
        trigger: "item",
        backgroundColor: theme.tooltipBg,
        borderColor: theme.tooltipBorder,
        textStyle: { color: theme.text, fontSize: 12 },
        formatter: (params: any) => {
          const [hour, weekday, total] = params.value;
          const unit = translate(
            total === 1 ? "agentAnalytic.run" : "agentAnalytic.runs",
          );
          return `<b>${DAYS[weekday]} ${hour}:00</b><br/>${total} ${unit}`;
        },
      },
      series: [
        {
          type: "heatmap",
          data: fullGrid.map((item) => ({
            value: item,
            emphasis: {
              itemStyle: {
                color: getHeatHoverColor(item[2], maxHeatmapValue, theme),
              },
            },
          })),
          itemStyle: {
            borderWidth: 4,
            borderColor: theme.cardBg,
            borderRadius: 6,
          },
          // a thinner border makes the tile 1px bigger on each side
          emphasis: {
            itemStyle: { borderWidth: 2, borderColor: theme.cardBg },
          },
          label: { show: false },
        },
      ],
    };
  }, [analytics, theme, translate]);

  const listHeatColor = [
    theme.heatEmpty,
    theme.heatLow,
    `color-mix(in srgb, ${theme.heatLow}, ${theme.heatHigh})`,
    theme.heatHigh,
  ];

  const runHelp = (
    <Tooltip title={translate("agentAnalytic.runHelp")}>
      <span className="help">
        <QuestionIcon />
      </span>
    </Tooltip>
  );

  const periodText = ` · ${activePeriod} ${translate("agentAnalytic.days")}`;

  if (showToolbar && !isLoaded) {
    return <AnalyticSkeleton />;
  }

  return (
    <Wrapper>
      {showToolbar && (
        <div className="toolbar">
          <Segmented
            value={activePeriod}
            onChange={(value) => actSetAnalyticPeriod(value as number)}
            options={PERIODS}
          />
          <RealtimeIndicator
            text={`${translate("agentAnalytic.lastUpdated")}: ${formatTime(
              lastUpdatedAt || 0,
            )}`}
          />
        </div>
      )}

      <Fragment>
        {showStatStrip && (
          <StatStrip>
            <div className="stat-item">
              <div className="stat-value" style={{ color: "#52c41a" }}>
                <AnimatedNumber value={stats.totalDone} />
              </div>
              <div className="stat-label">
                {translate("agentAnalytic.stat.done")}
              </div>
            </div>

            <div className="stat-item">
              <div className="stat-value" style={{ color: "#ff4d4f" }}>
                <AnimatedNumber value={stats.totalFailed} />
              </div>
              <div className="stat-label">
                {translate("agentAnalytic.stat.failed")}
              </div>
            </div>

            <div className="stat-item">
              <div
                className="stat-value"
                style={{ color: "var(--color-primary)" }}
              >
                {finishedCount > 0 ? (
                  <Fragment>
                    <AnimatedNumber value={successRate} />%
                  </Fragment>
                ) : (
                  "—"
                )}
              </div>
              <div className="stat-label">
                {translate("agentAnalytic.stat.successRate")}
              </div>
            </div>

            <div className="stat-item">
              <div className="stat-value" style={{ color: "#722ed1" }}>
                {formatDuration(stats.avgDurationMs)}
              </div>
              <div className="stat-label">
                {translate("agentAnalytic.stat.avgDuration")}
              </div>
            </div>

            <div className="stat-item">
              <div className="stat-value" style={{ color: "#faad14" }}>
                <AnimatedNumber value={stats.pendingNow} />
              </div>
              <div className="stat-label">
                {translate("agentAnalytic.stat.pending")}
              </div>
            </div>

            <div className="stat-item">
              <div className="stat-value" style={{ color: "#13c2c2" }}>
                <AnimatedNumber value={stats.inProgressNow} />
              </div>
              <div className="stat-label">
                {translate("agentAnalytic.stat.inProgress")}
              </div>
            </div>
          </StatStrip>
        )}

        <ChartGrid>
          <ChartBox>
            <div className="chart-title">
              {showToolbar
                ? translate("agentAnalytic.chart.taskActivity")
                : `${translate("agentAnalytic.chart.agentTaskActivity")}${periodText}`}
            </div>

            {analytics && finishedCount === 0 ? (
              <div className="no-data">
                <span>{translate("agentAnalytic.empty.noFinishedTask")}</span>
              </div>
            ) : (
              <ReactECharts
                theme={CHART_THEME}
                option={activityChartOptions}
                style={{ height: "240px", width: "100%" }}
                notMerge={true}
              />
            )}
          </ChartBox>

          <ChartBox>
            <div className="chart-title">
              {showToolbar
                ? translate("agentAnalytic.chart.peakHours")
                : `${translate("agentAnalytic.chart.agentPeakHours")}${periodText}`}
              {runHelp}
            </div>

            {analytics?.listHour.length === 0 ? (
              <div className="no-data">
                <span>{translate("agentAnalytic.empty.noAgentData")}</span>
              </div>
            ) : (
              <Fragment>
                <ReactECharts
                  theme={CHART_THEME}
                  option={peakHoursChartOptions}
                  style={{ height: "220px", width: "100%" }}
                  notMerge={true}
                />

                <HeatLegend>
                  {translate("agentAnalytic.less")}
                  {listHeatColor.map((color) => (
                    <span
                      className="tile"
                      key={color}
                      style={{ background: color }}
                    />
                  ))}
                  {translate("agentAnalytic.more")}
                </HeatLegend>
              </Fragment>
            )}
          </ChartBox>
        </ChartGrid>

        {showToolbar && analytics && (
          <ChartGrid className="usage">
            <ChartBox>
              <div className="chart-title">
                {translate("agentAnalytic.chart.activeAgents")}
                {runHelp}
              </div>
              {listSlice.length > 0 ? (
                <AgentDonut listSlice={listSlice} theme={theme} />
              ) : (
                <div className="no-data">
                  <span>{translate("agentAnalytic.empty.noAgentData")}</span>
                </div>
              )}
            </ChartBox>

            <ChartBox>
              <div className="chart-title">
                {translate("agentAnalytic.chart.toolFlow")}
              </div>
              {listToolUse.length > 0 ? (
                <ToolFlow
                  listToolUse={listToolUse}
                  listSlice={listSlice}
                  theme={theme}
                />
              ) : (
                <div className="no-data">
                  <span>{translate("agentAnalytic.empty.noTool")}</span>
                </div>
              )}
            </ChartBox>
          </ChartGrid>
        )}
      </Fragment>
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    isLightMode: state?.Layout?.isLightMode ?? true,
    savedAnalyticPeriod: state?.Agent?.analyticPeriod || null,
  }),
  { actSetAnalyticPeriod },
)(AgentAnalytic);
