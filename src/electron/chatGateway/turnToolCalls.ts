import {
  TodoItemStatus,
  TOOL_STOP_STATE,
  ToolCallStateStatus,
  WALLET_PROGRESS_STATUS,
  type IToolProgress,
  type ToolCallState,
} from "@/electron/type";
import { TOOL_KEYS } from "@/electron/constant";

const UNKNOWN_RESULT = "Still in progress when it stopped, check it";

type TodoInfo = { status: TodoItemStatus; type?: string };

const LIST_TODO_STATUS = Object.values(TodoItemStatus);

// LangChain sometimes wraps the tool input: { input: '{"chain":"base"}' }
const unwrapInput = (input: any): Record<string, unknown> => {
  if (typeof input?.input !== "string") {
    return input || {};
  }
  try {
    const parsed = JSON.parse(input.input);
    const isObject =
      parsed && typeof parsed === "object" && !Array.isArray(parsed);
    return isObject ? parsed : input;
  } catch {
    return input;
  }
};

// The tool calls of one run. They are saved together with the agent's answer
export class TurnToolCalls {
  private mapToolCall = new Map<string, ToolCallState>();
  // the agent sometimes leaves out older todos when it writes the list again, so keep all of them
  private mapTodo = new Map<string, TodoInfo>();

  start = (runId: string, toolName: string, input: unknown): void => {
    this.mapToolCall.set(runId, {
      runId,
      toolName,
      input: unwrapInput(input),
      state: ToolCallStateStatus.RUNNING,
      startedAt: Date.now(),
    });
  };

  complete = (runId: string, result: string, isError: boolean): void => {
    const toolCall = this.mapToolCall.get(runId);
    if (!toolCall) {
      return;
    }
    toolCall.state = isError
      ? ToolCallStateStatus.ERROR
      : ToolCallStateStatus.DONE;
    toolCall.result = result;
    toolCall.endedAt = Date.now();

    if (toolCall.toolName === TOOL_KEYS.WRITE_TODOS) {
      this.updateTodos(toolCall.input?.todos);
    }
  };

  setProgress = (runId: string, progress: IToolProgress): void => {
    const toolCall = this.mapToolCall.get(runId);
    if (toolCall) {
      toolCall.progress = progress;
    }
  };

  updateTodos = (listTodo: unknown): void => {
    if (!Array.isArray(listTodo)) {
      return;
    }
    for (const todo of listTodo) {
      if (todo?.content) {
        const status = LIST_TODO_STATUS.includes(todo.status)
          ? todo.status
          : TodoItemStatus.PENDING;
        this.mapTodo.set(todo.content, { status, type: todo.type });
      }
    }
    this.showTodosInLastCard();
  };

  // the run ended: nothing is running any more
  finish = (errorMessage?: string): ToolCallState[] => {
    for (const toolCall of this.mapToolCall.values()) {
      if (toolCall.state !== ToolCallStateStatus.RUNNING) {
        continue;
      }
      if (toolCall.progress) {
        this.stopProgress(toolCall, toolCall.progress);
      } else {
        toolCall.state = ToolCallStateStatus.ERROR;
        toolCall.result = errorMessage || toolCall.result;
      }
    }
    for (const todo of this.mapTodo.values()) {
      if (todo.status === TodoItemStatus.IN_PROGRESS) {
        todo.status = TodoItemStatus.COMPLETED;
      }
    }
    this.showTodosInLastCard();
    return Array.from(this.mapToolCall.values());
  };

  // the user stopped a swap or a transfer: the card keeps what was done
  private stopProgress = (
    toolCall: ToolCallState,
    progress: IToolProgress,
  ): void => {
    toolCall.state = ToolCallStateStatus.DONE;
    toolCall.endedAt = Date.now();
    toolCall.progress = {
      ...progress,
      stopState: TOOL_STOP_STATE.STOPPED,
      listWallet: progress.listWallet.map((wallet) =>
        wallet.status === WALLET_PROGRESS_STATUS.RUNNING
          ? {
              ...wallet,
              status: WALLET_PROGRESS_STATUS.FAILED,
              note: UNKNOWN_RESULT,
            }
          : wallet,
      ),
    };
  };

  private showTodosInLastCard = (): void => {
    const lastTodoCall = Array.from(this.mapToolCall.values())
      .filter((toolCall) => toolCall.toolName === TOOL_KEYS.WRITE_TODOS)
      .pop();
    if (!lastTodoCall || this.mapTodo.size === 0) {
      return;
    }
    const todos = Array.from(this.mapTodo.entries()).map(([content, todo]) => ({
      content,
      ...todo,
    }));
    lastTodoCall.input = { todos };
  };
}
