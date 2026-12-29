import { useMemo } from "react";
import ReactECharts from "echarts-for-react";
import { CHART_THEME } from "@/config/chart";
import _ from "lodash";
import { AnimatedNumber } from "@/component";
import { useTranslation } from "@/hook";
import { IAgentSlice, IChartTheme } from "../util";
import { Wrapper } from "./style";

type IProps = {
  listSlice: IAgentSlice[];
  theme: IChartTheme;
};

const AgentDonut = ({ listSlice, theme }: IProps) => {
  const { translate, locale } = useTranslation();
  const total = _.sumBy(listSlice, "total");

  const getRunUnit = (count: number): string =>
    translate(count === 1 ? "agentAnalytic.run" : "agentAnalytic.runs");

  const option = useMemo(
    () => ({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: theme.tooltipBg,
        borderColor: theme.tooltipBorder,
        textStyle: { color: theme.text, fontSize: 12 },
        formatter: (params: any) =>
          `<b>${_.escape(params.name)}</b><br/>${params.value.toLocaleString()} ${getRunUnit(params.value)} · ${params.percent}%`,
      },
      series: [
        {
          type: "pie",
          radius: ["78%", "92%"],
          padAngle: listSlice.length > 1 ? 3 : 0,
          minAngle: 6,
          itemStyle: { borderRadius: 8 },
          label: { show: false },
          emphasis: { scaleSize: 4 },
          data: listSlice.map((slice) => ({
            name: slice.name,
            value: slice.total,
            itemStyle: { color: slice.color },
          })),
        },
      ],
    }),
    [listSlice, theme, locale],
  );

  return (
    <Wrapper>
      <div className="donut">
        <ReactECharts
          theme={CHART_THEME}
          option={option}
          style={{ height: "100%", width: "100%" }}
          notMerge={true}
        />
        <div className="center">
          <div className="total">
            <AnimatedNumber value={total} />
          </div>
          <div className="caption">{translate("agentAnalytic.agentRuns")}</div>
        </div>
      </div>

      <div className="list-agent">
        {listSlice.map((slice) => (
          <div key={slice.id} className="agent">
            <span className="dot" style={{ backgroundColor: slice.color }} />
            <span className="name" title={slice.name}>
              {slice.name}
            </span>
            {slice.failed > 0 && (
              <span className="failed">
                {slice.failed.toLocaleString()}{" "}
                {translate("agentAnalytic.failed")}
              </span>
            )}
            <span className="count">
              {slice.total.toLocaleString()}{" "}
              <span className="unit">{getRunUnit(slice.total)}</span>
            </span>
          </div>
        ))}
      </div>
    </Wrapper>
  );
};

export default AgentDonut;
