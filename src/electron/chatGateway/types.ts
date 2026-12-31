export enum ChatRole {
  HUMAN = "human",
  AI = "ai",
  TOOL = "tool",
  SUMMARY = "summary",
}

/** A stored chat history record (role/content pair saved to the database). */
export type IChatMessage = {
  id?: number;
  role: ChatRole;
  content: string;
  isSummary?: boolean;
  summaryUpTo?: number | null;
  timestamp: number;
  platformChatId?: string;
  topicId?: number | null;
  sessionId?: string | null;
  runId?: string | null;
  toolCallSequence?: string | null;
  todoTemplate?: string | null;
  runOutcome?: string | null;
};
