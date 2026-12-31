import { Fragment, useEffect, useRef, useState } from "react";
import { message as antdMessage } from "antd";
import copy from "copy-to-clipboard";
import { useTranslation } from "@/hook";
import dayjs from "dayjs";
import { formatMessengerTime } from "@/service/util";
import { CopyIcon, CheckIcon } from "@/component/Icon";
import MarkdownContent from "@/component/MarkdownContent";
import { ChatRole } from "@/electron/chatGateway/types";
import ToolCallGroup from "../ToolCallCard";
import { type DisplayMessage, ToolCallStateStatus } from "../util";
import { ExecutingToolBadge, LoadingDotsWrapper } from "../style";

const COPIED_RESET_MS = 1500;

export const LoadingDots = () => (
  <LoadingDotsWrapper>
    <span></span>
    <span></span>
    <span></span>
  </LoadingDotsWrapper>
);

const CopyButton = ({ content }: { content: string }) => {
  const { translate } = useTranslation();
  const [isCopied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const onCopy = () => {
    copy(content);
    antdMessage.success(translate("copied"));
    setCopied(true);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => setCopied(false), COPIED_RESET_MS);
  };

  return (
    <div
      className={`${isCopied ? "copied" : ""} copy-icon icon-motion`}
      onClick={onCopy}
    >
      {isCopied ? <CheckIcon /> : <CopyIcon />}
    </div>
  );
};

export const isUserMessage = (role: string): boolean =>
  role === ChatRole.HUMAN || role === "user";

type IProps = {
  message: DisplayMessage;
  // marks the element so the list can keep its place when history is prepended
  messageKey?: string;
  // the list shows date separators, so the footer needs only the time
  isTimeOnly?: boolean;
  extractWebStateMap?: Map<string, ToolCallStateStatus>;
};

const ChatMessage = ({
  message,
  messageKey,
  isTimeOnly,
  extractWebStateMap,
}: IProps) => {
  const { translate } = useTranslation();
  const isUser = isUserMessage(message.role);
  const getTimestampText = (): string => {
    if (!message.timestamp) {
      return "";
    }
    // the date separators above already show the day
    if (isTimeOnly) {
      return dayjs(message.timestamp).format("HH:mm");
    }
    return formatMessengerTime(message.timestamp.getTime());
  };

  const timestamp = getTimestampText();
  const hasToolCalls = Boolean(message.toolCalls && message.toolCalls.length);
  const isThinking = Boolean(message.isLoading) && !message.content;

  const renderAgentActivity = () => {
    if (hasToolCalls) {
      return (
        <ToolCallGroup
          toolCalls={message.toolCalls || []}
          isActive={
            Boolean(message.isLoading) ||
            Boolean(message.executingToolText) ||
            Boolean(message.isAgentProcessing)
          }
          extractWebStateMap={extractWebStateMap}
        />
      );
    }

    if (isThinking) {
      return (
        <ExecutingToolBadge>
          <span className="spinner" />
          {message.executingToolText || translate("agent.thinking")}
        </ExecutingToolBadge>
      );
    }
    return null;
  };

  return (
    <div className={message.className} data-message-key={messageKey}>
      <div className="message-content">
        <div className="message-bubble-wrapper">
          <div className="bubble">
            {isUser ? (
              <Fragment>
                {message.content}
                {message.isLoading && <LoadingDots />}
              </Fragment>
            ) : (
              <Fragment>
                {renderAgentActivity()}
                {message.content && (
                  <MarkdownContent content={message.content} />
                )}
              </Fragment>
            )}
          </div>

          {(timestamp || !message.isLoading) && (
            <div className="message-footer">
              {timestamp && <div className="timestamp">{timestamp}</div>}
              {!message.isLoading && <CopyButton content={message.content} />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatMessage;
