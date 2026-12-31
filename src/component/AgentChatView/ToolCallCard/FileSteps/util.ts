import { TOOL_KEYS } from "@/electron/constant";
import { type ToolCallState, ToolCallStateStatus } from "../../util";
import { unwrapInput } from "../util";

enum FileStepKind {
  SKILL = "skill",
  FILE = "file",
  FOLDER = "folder",
  SEARCH = "search",
}

type FileStep = {
  kind: FileStepKind;
  name: string; // short, example: "coingecko"
  detail: string; // full, example: "/skills/coingecko/SKILL.md"
};

// the same file read twice is one line with a count of 2
type FileStepLine = { detail: string; count: number; error: string };

const FILE_TOOL_NAMES = new Set<string>([
  TOOL_KEYS.LS,
  TOOL_KEYS.READ_FILE,
  TOOL_KEYS.GREP,
  TOOL_KEYS.FIND,
  "glob",
]);

const isFileTool = (toolName: string): boolean => FILE_TOOL_NAMES.has(toolName);

const getLastPart = (path: string): string =>
  path.split("/").filter(Boolean).pop() || path;

const getFileStep = (toolCall: ToolCallState): FileStep => {
  const input = unwrapInput(toolCall.input || {});
  const path = String(input.file_path || input.path || "/");

  if (input.pattern) {
    const pattern = `"${input.pattern}"`;
    return {
      kind: FileStepKind.SEARCH,
      name: pattern,
      detail: `${pattern} in ${path}`,
    };
  }

  // "/skills/coingecko/references/coins.md" belongs to the skill "coingecko"
  const skillName = path.match(/^\/?skills\/([^/]+)/)?.[1];
  if (skillName) {
    return { kind: FileStepKind.SKILL, name: skillName, detail: path };
  }
  const isFolder = toolCall.toolName === TOOL_KEYS.LS;
  return {
    kind: isFolder ? FileStepKind.FOLDER : FileStepKind.FILE,
    name: getLastPart(path),
    detail: path,
  };
};

const LIVE_LABEL: Record<FileStepKind, string> = {
  [FileStepKind.SKILL]: "Reading skill",
  [FileStepKind.FILE]: "Reading file",
  [FileStepKind.FOLDER]: "Browsing",
  [FileStepKind.SEARCH]: "Searching",
};

const formatCount = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

// example: "Read 2 skills, 1 file, browsed 1 folder"
const getDoneLabel = (listStep: FileStep[]): string => {
  const countUnique = (kind: FileStepKind, key: "name" | "detail"): number =>
    new Set(
      listStep.filter((step) => step.kind === kind).map((step) => step[key]),
    ).size;
  const skillCount = countUnique(FileStepKind.SKILL, "name");
  const fileCount = countUnique(FileStepKind.FILE, "detail");
  const folderCount = countUnique(FileStepKind.FOLDER, "detail");
  const searchCount = countUnique(FileStepKind.SEARCH, "name");

  const listRead = [
    skillCount && formatCount(skillCount, "skill", "skills"),
    fileCount && formatCount(fileCount, "file", "files"),
  ].filter(Boolean);
  const label = [
    listRead.length > 0 && `read ${listRead.join(", ")}`,
    folderCount && `browsed ${formatCount(folderCount, "folder", "folders")}`,
    searchCount && `searched ${formatCount(searchCount, "time", "times")}`,
  ]
    .filter(Boolean)
    .join(", ");
  return label.charAt(0).toUpperCase() + label.slice(1);
};

/**
 * The text of the merged line.
 * @isLive: the agent can still add a step, so only the newest one is shown
 */
const getFileStepsText = (
  listToolCall: ToolCallState[],
  isLive: boolean,
): { label: string; names: string } => {
  const listStep = listToolCall.map(getFileStep);
  const lastStep = listStep[listStep.length - 1];
  if (isLive) {
    return { label: LIVE_LABEL[lastStep.kind], names: lastStep.name };
  }
  const listName = Array.from(new Set(listStep.map((step) => step.name)));
  return { label: getDoneLabel(listStep), names: listName.join(", ") };
};

const getFileStepLines = (listToolCall: ToolCallState[]): FileStepLine[] => {
  const mapLine = new Map<string, FileStepLine>();
  listToolCall.forEach((toolCall) => {
    const { detail } = getFileStep(toolCall);
    const line = mapLine.get(detail) || { detail, count: 0, error: "" };
    const isError = toolCall.state === ToolCallStateStatus.ERROR;
    mapLine.set(detail, {
      detail,
      count: line.count + 1,
      error: isError ? toolCall.result || "Unknown error" : line.error,
    });
  });
  return Array.from(mapLine.values());
};

/**
 * File steps next to each other become one block, any other step is its own
 * block. A step with a text before it starts a new block.
 */
const groupFileSteps = (listToolCall: ToolCallState[]): ToolCallState[][] => {
  const listBlock: ToolCallState[][] = [];
  listToolCall.forEach((toolCall) => {
    const lastBlock = listBlock[listBlock.length - 1];
    const canJoin =
      lastBlock &&
      !toolCall.preamble &&
      isFileTool(toolCall.toolName) &&
      isFileTool(lastBlock[0].toolName);
    if (canJoin) {
      lastBlock.push(toolCall);
    } else {
      listBlock.push([toolCall]);
    }
  });
  return listBlock;
};

export { isFileTool, getFileStepsText, getFileStepLines, groupFileSteps };
