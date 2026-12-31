import { AIMessage, HumanMessage } from "@langchain/core/messages";
import dayjs from "dayjs";
import { TOOL_KEYS } from "@/electron/constant";
import { chatHistoryDB } from "@/electron/database/chatHistory";
import { ToolCallStateStatus, type ToolCallState } from "@/electron/type";
import { ChatRole, type IChatMessage } from "./types";

const MAX_LOADED_MESSAGES = 60;
const MAX_ACTIONS = 10;
const MAX_ACTION_RESULT_LENGTH = 400;

// tools that must not be done twice by mistake
const LIST_ACTION_TOOL: string[] = [
  TOOL_KEYS.SWAP_ON_JUPITER,
  TOOL_KEYS.SWAP_ON_KYBERSWAP,
  TOOL_KEYS.TRANSFER_SOLANA_TOKEN,
  TOOL_KEYS.LAUNCH_PUMPFUN_TOKEN,
  TOOL_KEYS.RUN_WORKFLOW,
];

export type TopicThread = {
  messages: (HumanMessage | AIMessage)[];
  note: string; // goes before the next message of the user
};

type Turn = { isUser: boolean; text: string };

// AI providers want user and agent messages one after the other
const addTurn = (listTurn: Turn[], turn: Turn): void => {
  const lastTurn = listTurn[listTurn.length - 1];
  if (!lastTurn && !turn.isUser) {
    return;
  }
  if (lastTurn?.isUser && turn.isUser) {
    listTurn.push({ isUser: false, text: "(no answer was saved)" });
  }
  if (lastTurn && !lastTurn.isUser && !turn.isUser) {
    lastTurn.text = `${lastTurn.text}\n\n${turn.text}`;
    return;
  }
  listTurn.push(turn);
};

const parseToolCalls = (text?: string | null): ToolCallState[] => {
  try {
    const listToolCall = JSON.parse(text || "[]");
    return Array.isArray(listToolCall) ? listToolCall : [];
  } catch {
    return [];
  }
};

const getActionStatus = (toolCall: ToolCallState): string => {
  if (toolCall.progress?.stopState) {
    return "stopped before the end";
  }
  return toolCall.state === ToolCallStateStatus.DONE ? "done" : "failed";
};

// example: "- 2026-12-31 10:20 swap_on_jupiter, done: {...}"
const getListAction = (rows: IChatMessage[]): string[] =>
  rows
    .flatMap((row) =>
      parseToolCalls(row.toolCallSequence)
        .filter(({ toolName }) => LIST_ACTION_TOOL.includes(toolName))
        .map((toolCall) => {
          const time = dayjs(row.timestamp).format("YYYY-MM-DD HH:mm");
          const result = String(toolCall.result || "no result was saved");
          return `- ${time} ${toolCall.toolName}, ${getActionStatus(toolCall)}: ${result.slice(0, MAX_ACTION_RESULT_LENGTH)}`;
        }),
    )
    .slice(-MAX_ACTIONS);

const createNote = (rows: IChatMessage[]): string => {
  const lastRow = rows[rows.length - 1];
  if (!lastRow) {
    return "";
  }

  const lastTime = dayjs(lastRow.timestamp).format("YYYY-MM-DD HH:mm");
  const listLine = [
    `This chat was opened again. Its last message was at ${lastTime}. Prices and balances in it may be old, check them again before you use them. An approval given before does not count any more. Hidden values such as [PRIVATE_KEY_1] from older messages can't be used any more.`,
  ];
  const listAction = getListAction(rows);
  if (listAction.length > 0) {
    listLine.push(
      `These actions already ran, do not repeat them unless the user asks:\n${listAction.join("\n")}`,
    );
  }
  if (lastRow.role === ChatRole.HUMAN) {
    listLine.push(
      "The last message has no saved answer: the app may have closed while you were working. Some of its transactions may be done, so check the wallets before you do it again.",
    );
  }
  return `[${listLine.join("\n")}]\n\n`;
};

/**
 * Builds the conversation of a topic from the database: the summary, then the
 * messages after it. Used when the agent does not hold the topic in memory,
 * example: after a restart, or when an old topic is opened.
 *
 * @beforeId: the new message of the user, it is sent separately
 */
export const loadTopicThread = async (
  topicId: number,
  beforeId?: number,
): Promise<TopicThread> => {
  const [summary, summaryErr] = await chatHistoryDB.getSummary(topicId);
  const [rows, rowsErr] = await chatHistoryDB.getTopicMessages(topicId, {
    afterId: summary?.summaryUpTo || 0,
    beforeId,
    limit: MAX_LOADED_MESSAGES,
  });
  // an agent that forgot the chat can do the wrong trade, so stop here
  if (summaryErr || rowsErr) {
    throw new Error("Can't load the messages of this topic, please try again");
  }

  const listTurn: Turn[] = [];
  if (summary?.content) {
    addTurn(listTurn, {
      isUser: true,
      text: `This conversation continues from an earlier part that was summarized. Summary:\n\n${summary.content}`,
    });
    addTurn(listTurn, {
      isUser: false,
      text: "Understood. I have the context of the earlier part and will continue from there.",
    });
  }
  rows.forEach((row) => {
    addTurn(listTurn, {
      isUser: row.role === ChatRole.HUMAN,
      text: row.content || "(no text)",
    });
  });
  // the next message is from the user, so the last one here is from the agent
  if (listTurn[listTurn.length - 1]?.isUser) {
    listTurn.push({ isUser: false, text: "(no answer was saved)" });
  }

  return {
    messages: listTurn.map(({ isUser, text }) =>
      isUser ? new HumanMessage(text) : new AIMessage(text),
    ),
    note: createNote(rows),
  };
};
