import { useMemo } from "react";
import ReactECharts from "echarts-for-react";
import _ from "lodash";
import { useTranslation } from "@/hook";
import { IAgentToolUse } from "@/electron/type";
import { buildToolFlow, IAgentSlice, IChartTheme } from "../util";

const CHART_HEIGHT = 380;
const CHART_PADDING = 10;
const TOOL_LABEL_WIDTH = 190;
const MIN_NODE_GAP = 14;
const MAX_NODE_GAP = 80;
const MAX_NODE_HEIGHT = 24; // average height of one tool

/**
 * The chart always fills its height, so a few tools would become huge blocks.
 * Example: 3 tools get 72px of bands with 80px gaps, in the middle of the card
 */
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
          lineStyle: { curveness: 0.5, opacity: 0.28 },
          label: {
            color: theme.text,
            fontSize: 12,
            width: TOOL_LABEL_WIDTH,
            overflow: "truncate",
            formatter: ({ name }: any) => mapLabel[name],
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
          links: listLink.map(({ color, ...link }) => ({
            ...link,
            lineStyle: { color },
          })),
        },
      ],
    };
  }, [listToolUse, listSlice, theme, locale]);

  return (
    <ReactECharts
      option={option}
      style={{ height: CHART_HEIGHT, width: "100%" }}
      notMerge={true}
    />
  );
};

export default ToolFlow;
