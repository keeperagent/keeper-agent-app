import { Fragment, ReactNode, useEffect, useRef } from "react";
import { useTranslation } from "@/hook";
import { ChatRole } from "@/electron/chatGateway/types";
import { DownArrowIcon } from "@/component/Icon";
import { useChatScroll } from "@/component/AgentChatView/useChatScroll";
import { createDateSeparatorTracker } from "@/component/AgentChatView/dateSeparator";
import type {
  useWorkflowAgent,
  WorkflowAgentMessage,
} from "@/hook/workflowAgent";
import ChatMessage, {
  LoadingDots,
} from "@/component/AgentChatView/ChatMessage";
import type { DisplayMessage } from "@/component/AgentChatView/util";
import type {
  AskUserInput,
  SubmitPlanInput,
} from "@/electron/workflowAgent/interaction/schemas";
import { InteractionKind } from "@/electron/workflowAgent/interaction/pendingInteractions";
import ClarifyCard from "../ClarifyCard";
import PlanCard from "../PlanCard";
import BrowserActivity from "../BrowserActivity";
import { AgentConversationWrapper, ConversationAreaWrapper } from "./style";

type WorkflowAgentHook = ReturnType<typeof useWorkflowAgent>;

type IProps = {
  agent: WorkflowAgentHook;
  proposalCard?: ReactNode;
  startScreen?: ReactNode;
};

const toDisplayMessage = (message: WorkflowAgentMessage): DisplayMessage => {
  let className = "message assistant";
  if (message.role === ChatRole.HUMAN) {
    className = "message user";
  } else if (message.isError) {
    className = "message assistant error";
  }

  return {
    role: message.role,
    label: "",
    content: message.text,
    className,
    timestamp: message.timestamp ? new Date(message.timestamp) : undefined,
    toolCalls: message.toolCalls,
  };
};

const AgentConversation = (props: IProps) => {
  const { agent, proposalCard, startScreen } = props;
  const { translate } = useTranslation();
  const bottomRef = useRef<HTMLDivElement>(null);
  // true until the first messages (the restored conversation) have settled at the bottom
  const isInitialScrollRef = useRef(true);
  const initialScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const wasRunningRef = useRef(false);
  const {
    messages,
    streamingText,
    toolSteps,
    interaction,
    isRunning,
    browserActivity,
    hasOlderMessages,
    isLoadingOlder,
    hasLoadedHistory,
    loadOlderMessages,
  } = agent;

  const {
    scrollerRef,
    onScroll,
    isAtBottom,
    isAtBottomRef,
    hasNewBelow,
    setHasNewBelow,
    markAtBottom,
    consumePrepend,
  } = useChatScroll({
    firstKey: messages[0]?.id,
    listVersion: messages,
    hasOlderMessages,
    isLoadingOlder,
    onLoadOlder: loadOlderMessages,
    isPrefetchReady: () => !isInitialScrollRef.current,
  });

  const scrollToBottom = (behavior: ScrollBehavior) => {
    bottomRef.current?.scrollIntoView?.({ behavior, block: "end" });
  };

  useEffect(() => {
    return () => {
      if (initialScrollTimerRef.current) {
        clearTimeout(initialScrollTimerRef.current);
      }
    };
  }, []);

  // the last message changed, something new at the bottom
  const lastMessageId = messages[messages.length - 1]?.id;
  const previousLastIdRef = useRef(lastMessageId);
  useEffect(() => {
    const isNewMessage =
      Boolean(lastMessageId) && lastMessageId !== previousLastIdRef.current;
    previousLastIdRef.current = lastMessageId;
    const justFinished = wasRunningRef.current && !isRunning;
    wasRunningRef.current = isRunning;

    if (messages.length === 0 && !isRunning) {
      isInitialScrollRef.current = true;
      return;
    }

    // older messages were revealed above
    if (consumePrepend()) {
      return;
    }

    if (isInitialScrollRef.current) {
      scrollToBottom("instant");
      if (!initialScrollTimerRef.current) {
        initialScrollTimerRef.current = setTimeout(() => {
          isInitialScrollRef.current = false;
          initialScrollTimerRef.current = null;
        }, 500);
      }
      return;
    }

    // your own message always brings you back down
    const isOwnMessage =
      isNewMessage && messages[messages.length - 1]?.role === ChatRole.HUMAN;
    if (isOwnMessage) {
      markAtBottom();
    }
    // scrolled up to read, don't pull the reader down
    if (!isAtBottomRef.current && !isOwnMessage) {
      setHasNewBelow(true);
      return;
    }

    if (isNewMessage || justFinished) {
      scrollToBottom("smooth");
    } else if (isRunning) {
      scrollToBottom("instant");
    } else {
      scrollToBottom("smooth");
    }
  }, [
    messages,
    isRunning,
    streamingText,
    toolSteps.length,
    interaction,
    proposalCard,
    browserActivity?.steps.length,
  ]);

  const onJumpToLatest = () => {
    markAtBottom();
    bottomRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  };

  // the whole history is shown
  const showConversationStart =
    hasLoadedHistory && !hasOlderMessages && messages.length > 0;
  const hasContent = messages.length > 0 || isRunning;

  const renderInteraction = () => {
    if (!interaction) {
      return null;
    }

    if (interaction.kind === InteractionKind.ASK_USER) {
      return (
        <ClarifyCard
          key={interaction.id}
          request={interaction.payload as AskUserInput}
          onCancel={() => agent.answer({ cancelled: true })}
        />
      );
    }

    return (
      <PlanCard
        key={interaction.id}
        plan={interaction.payload as SubmitPlanInput}
        onSubmit={agent.answer}
      />
    );
  };

  const liveMessage: DisplayMessage = {
    role: ChatRole.AI,
    label: "",
    content: streamingText,
    className: "message assistant streaming",
    isLoading: true,
    toolCalls: toolSteps,
  };

  const renderMessages = () => {
    const getDateSeparator = createDateSeparatorTracker(translate);
    return messages.map((message) => {
      const displayMessage = toDisplayMessage(message);

      return (
        <Fragment key={message.id}>
          {getDateSeparator(displayMessage)}

          <ChatMessage
            message={displayMessage}
            messageKey={message.id}
            isTimeOnly
          />

          {message.isStopped && (
            <div className="stopped">
              ■ {translate("workflowAgent.turnStopped")}
            </div>
          )}
        </Fragment>
      );
    });
  };

  return (
    <ConversationAreaWrapper className="conversation-area">
      <div className="conversation" ref={scrollerRef} onScroll={onScroll}>
        {startScreen}

        <AgentConversationWrapper>
          {showConversationStart && (
            <div className="conversation-start">
              {translate("agent.chat.beginningOfConversation")}
            </div>
          )}

          {renderMessages()}

          {isRunning && <ChatMessage message={liveMessage} />}

          {isRunning && browserActivity && (
            <BrowserActivity activity={browserActivity} onStop={agent.stop} />
          )}

          {renderInteraction()}
          {proposalCard}
          <div ref={bottomRef} />
        </AgentConversationWrapper>
      </div>

      {isLoadingOlder && (
        <div className="older-loading">
          <LoadingDots />
        </div>
      )}

      {!isAtBottom && hasContent && (
        <div
          className="jump-to-latest"
          onClick={onJumpToLatest}
          title={translate("agent.chat.jumpToLatest")}
        >
          <DownArrowIcon width={14} height={14} />
          {hasNewBelow && <span className="new-dot" />}
        </div>
      )}
    </ConversationAreaWrapper>
  );
};

export default AgentConversation;
