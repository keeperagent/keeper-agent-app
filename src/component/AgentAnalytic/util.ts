import _ from "lodash";
import { color as chartColor } from "echarts";
import { getToolDisplayName } from "@/electron/constant";
import {
  BASE_TOOL_REGISTRY,
  BaseToolGroup,
} from "@/electron/agentCore/baseTool/registry";
import { IAgentToolUse, IAgentUsage } from "@/electron/type";

export const buildTheme = (isLightMode: boolean) => ({
  text: isLightMode ? "#555" : "#c8c8c8",
  grid: isLightMode ? "#ebebeb" : "#252525",
  axis: isLightMode ? "#ddd" : "#383838",
  tooltipBg: isLightMode ? "#fff" : "#1c1c1c",
  tooltipBorder: isLightMode ? "#e0e0e0" : "#383838",
  node: isLightMode ? "#b8b8c4" : "#5a5a66",
  cardBg: isLightMode ? "#ffffff" : "#141414",
  heatEmpty: isLightMode ? "#f0f0f0" : "#242424",
  heatLow: isLightMode ? "#dcf1d1" : "#2b4022",
  heatHigh: "#52c41a",
  heatHover: isLightMode ? "#000000" : "#ffffff",
});

export type IChartTheme = ReturnType<typeof buildTheme>;

export const getHeatHoverColor = (
  total: number,
  maxTotal: number,
  theme: IChartTheme,
): string => {
  let tileColor = theme.heatEmpty;
  if (total > 0) {
    tileColor = chartColor.lerp(total / maxTotal, [
      theme.heatLow,
      theme.heatHigh,
    ]) as string;
  }
  return chartColor.lerp(0.15, [tileColor, theme.heatHover]) as string;
};

const LIST_AGENT_COLOR = [
  "#7c6cf0",
  "#2bb8c4",
  "#3fb68b",
  "#e0a030",
  "#e0607e",
];
const OTHER_COLOR = "#8a8a94";
const MAX_TOOL = 10;

const MAP_TOOL_GROUP_COLOR: Partial<Record<BaseToolGroup, string>> = {
  [BaseToolGroup.RESEARCH]: "#4d9bf0",
  [BaseToolGroup.CODE_EXECUTION]: "#5cc98a",
  [BaseToolGroup.TRANSACTION]: "#f0a04b",
};
const MAP_TOOL_GROUP = _.mapValues(_.keyBy(BASE_TOOL_REGISTRY, "key"), "group");

const getToolColor = (toolName: string, defaultColor: string): string =>
  MAP_TOOL_GROUP_COLOR[MAP_TOOL_GROUP[toolName]] || defaultColor;
const OTHER_ID = 0; // no agent has the id 0

export type IAgentSlice = {
  id: number;
  name: string;
  total: number;
  failed: number;
  color: string;
};

// the 5 most active agents, and all the other ones together
export const getListAgentSlice = (
  listAgent: IAgentUsage[],
  otherName: string,
): IAgentSlice[] => {
  const listSorted = _.orderBy(
    listAgent.filter((agent) => agent.total > 0),
    ["total"],
    ["desc"],
  );
  const listShown = listSorted.slice(0, LIST_AGENT_COLOR.length);
  const listOther = listSorted.slice(LIST_AGENT_COLOR.length);

  const listSlice = listShown.map((agent, index) => ({
    ...agent,
    color: LIST_AGENT_COLOR[index],
  }));
  if (listOther.length > 0) {
    listSlice.push({
      id: OTHER_ID,
      name: otherName,
      total: _.sumBy(listOther, "total"),
      failed: _.sumBy(listOther, "failed"),
      color: OTHER_COLOR,
    });
  }
  return listSlice;
};

type IFlowNode = {
  name: string; // unique, e.g. "agent:3"
  label: string;
  color: string;
  failed: number;
};
type IFlowLink = {
  source: string;
  target: string;
  value: number;
  failed: number;
};

const sumLink = (listLink: IFlowLink[]): IFlowLink[] =>
  Object.values(
    _.groupBy(listLink, ({ source, target }) => `${source}>${target}`),
  ).map((listSame) => ({
    ...listSame[0],
    value: _.sumBy(listSame, "value"),
    failed: _.sumBy(listSame, "failed"),
  }));

/**
 * Who started the work -> which agent did it -> with which tool.
 * Example: 12 calls of get_token_price by "Trader" in the chat give 2 bands:
 * Chat -> Trader (12) and Trader -> get_token_price (12)
 */
export const buildToolFlow = (
  listToolUse: IAgentToolUse[],
  listSlice: IAgentSlice[],
  nodeColor: string,
  getOriginName: (origin: string) => string,
  otherName: string,
): { listNode: IFlowNode[]; listLink: IFlowLink[] } => {
  const mapSlice = _.keyBy(listSlice, "id");
  const mapToolTotal = _.mapValues(_.groupBy(listToolUse, "toolName"), (list) =>
    _.sumBy(list, "total"),
  );
  const listTopTool = _.orderBy(
    Object.keys(mapToolTotal),
    [(toolName) => mapToolTotal[toolName]],
    ["desc"],
  ).slice(0, MAX_TOOL);

  const mapNode: Record<string, IFlowNode> = {};
  const addNode = (
    name: string,
    label: string,
    color: string,
    failed: number,
  ) => {
    mapNode[name] = {
      name,
      label,
      color,
      failed: (mapNode[name]?.failed || 0) + failed,
    };
  };

  const listLink: IFlowLink[] = [];
  listToolUse.forEach(({ origin, agentId, toolName, total, failed }) => {
    const slice = mapSlice[agentId] || mapSlice[OTHER_ID];
    if (!slice) {
      return;
    }
    const isTopTool = listTopTool.includes(toolName);
    const originNode = `origin:${origin}`;
    const agentNode = `agent:${slice.id}`;
    const toolNode = isTopTool ? `tool:${toolName}` : "tool:";

    addNode(originNode, getOriginName(origin), nodeColor, failed);
    addNode(agentNode, slice.name, slice.color, failed);
    addNode(
      toolNode,
      isTopTool ? getToolDisplayName(toolName) : otherName,
      getToolColor(isTopTool ? toolName : "", nodeColor),
      failed,
    );
    const link = { value: total, failed };
    listLink.push({ ...link, source: originNode, target: agentNode });
    listLink.push({ ...link, source: agentNode, target: toolNode });
  });

  return { listNode: Object.values(mapNode), listLink: sumLink(listLink) };
};
