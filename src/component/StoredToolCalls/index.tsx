import ToolCallGroup from "@/component/AgentChatView/ToolCallCard";
import { parseToolCallSequence } from "@/hook/agent";

type IProps = {
  toolCalls?: string | null; // JSON stored on an execution (step or task attempt)
  isActive?: boolean;
};

const StoredToolCalls = ({ toolCalls, isActive = false }: IProps) => {
  const listToolCall = parseToolCallSequence(toolCalls);
  if (listToolCall.length === 0) {
    return null;
  }
  return (
    <ToolCallGroup
      toolCalls={listToolCall}
      isActive={isActive}
      alwaysExpanded
      staticTodos
    />
  );
};

export default StoredToolCalls;
