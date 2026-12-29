import { useMemo } from "react";
import ReactECharts from "echarts-for-react";
import { CHART_THEME } from "@/config/chart";
import _ from "lodash";
import { useTranslation } from "@/hook";
import { IAgentToolUse } from "@/electron/type";
import { buildToolFlow, IAgentSlice, IChartTheme } from "../util";

const CHART_HEIGHT = 380;
const CHART_PADDING = 10;
const TOOL_LABEL_WIDTH = 230;
const MAX_LABEL_LENGTH = 25;
const MIN_NODE_GAP = 14;
const MAX_NODE_GAP = 40;
const MAX_NODE_HEIGHT = 16;

const getFlowLayout = (listNode: { name: string }[]) => {
  const listColumn = _.countBy(listNode, ({ name }) => name.split(":")[0]);
  const nodeCount = Math.max(...Object.values(listColumn), 1);
  const gapCount = nodeCount - 1;
  const fullHeight = CHART_HEIGHT - CHART_PADDING * 2;
  const bandHeight = Math.min(
    nodeCount * MAX_NODE_HEIGHT,
    fullHeight - gapCount * MIN_NODE_GAP,
  );
  const nodeGap = Math.min(
    (fullHeight - bandHeight) / Math.max(gapCount, 1),
    MAX_NODE_GAP,
  );
  const emptyHeight = fullHeight - bandHeight - gapCount * nodeGap;
  return { nodeGap, margin: CHART_PADDING + emptyHeight / 2 };
};

type IProps = {
  listToolUse: IAgentToolUse[];
  listSlice: IAgentSlice[];
  theme: IChartTheme;
};

const ToolFlow = ({ listToolUse, listSlice, theme }: IProps) => {
  const { translate, locale } = useTranslation();

  const option = useMemo(() => {
    const { listNode, listLink } = buildToolFlow(
      listToolUse,
      listSlice,
      theme.node,
      (origin) => translate(`agentAnalytic.origin.${origin}`),
      translate("agentAnalytic.others"),
    );
    const { nodeGap, margin } = getFlowLayout(listNode);
    const mapLabel = _.mapValues(_.keyBy(listNode, "name"), "label");

    const formatTooltip = ({ data, dataType, value }: any): string => {
      const title =
        dataType === "edge"
          ? `${mapLabel[data.source]} → ${mapLabel[data.target]}`
          : mapLabel[data.name];
      const calls = `${value} ${translate("agentAnalytic.toolCalls")}`;
      const failed =
        data.failed > 0
          ? ` · ${data.failed} ${translate("agentAnalytic.failed")}`
          : "";
      return `<b>${_.escape(title)}</b><br/>${calls}${failed}`;
    };

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: theme.tooltipBg,
        borderColor: theme.tooltipBorder,
        textStyle: { color: theme.text, fontSize: 12 },
        formatter: formatTooltip,
      },
      series: [
        {
          type: "sankey",
          top: margin,
          bottom: margin,
          left: 4,
          right: TOOL_LABEL_WIDTH + 10,
          nodeWidth: 8,
          nodeGap,
          draggable: false,
          itemStyle: { borderWidth: 0, borderRadius: 4 },
          // each band goes from the color of its start to the color of its end
          lineStyle: { color: "gradient", curveness: 0.5, opacity: 0.35 },
          label: {
            color: theme.text,
            fontSize: 12,
            width: TOOL_LABEL_WIDTH,
            formatter: ({ name, value }: any) =>
              `${_.truncate(mapLabel[name], { length: MAX_LABEL_LENGTH, omission: "…" })} · ${value}`,
          },
          emphasis: { focus: "trajectory", lineStyle: { opacity: 0.6 } },
          blur: {
            itemStyle: { opacity: 0.2 },
            lineStyle: { opacity: 0.05 },
            label: { opacity: 0.3 },
          },
          data: listNode.map(({ name, color, failed }) => ({
            name,
            failed,
            itemStyle: { color },
          })),
          links: listLink,
        },
      ],
    };
  }, [listToolUse, listSlice, theme, locale]);

  return (
    <ReactECharts
      theme={CHART_THEME}
      option={option}
      style={{ height: CHART_HEIGHT, width: "100%" }}
      notMerge={true}
    />
  );
};

export default ToolFlow;
