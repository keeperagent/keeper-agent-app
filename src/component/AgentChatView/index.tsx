import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { hasSecret } from "@/electron/service/secretGuard";
import { MESSAGE, TOOL_KEYS } from "@/electron/constant";
import { type TurnUsage } from "@/electron/type";
import { Alert } from "antd";
import { DownArrowIcon } from "@/component/Icon";
import { useTranslation, useSaveClipboardImage } from "@/hook";
import { ChatRole } from "@/electron/chatGateway/types";
import {
  AgentChatViewWrapper,
  DropOverlay,
  ComposerStatus,
  SecretWarning,
  ComposerMeta,
} from "./style";
import TokenUsageBadge from "./TokenUsageBadge";
import { type AttachedFile } from "./AttachedFiles";
import { LEAVE_DURATION } from "./AttachedFiles/FileCard/animation";
import {
  type DisplayMessage,
  fileInfoToAttached,
  fileToAttached,
} from "./util";
import { parseWebSearchResultItems, normalizeUrl } from "./ToolCallCard/util";
import { ToolCallStateStatus } from "./util";
import ChatComposer from "./ChatComposer";
import PlanReview from "./PlanReview";
import ChatMessage, { LoadingDots, isUserMessage } from "./ChatMessage";

import { useChatScroll } from "./useChatScroll";
import { createDateSeparatorTracker } from "./dateSeparator";

type Props = {
  messages: DisplayMessage[];
  loading: boolean;
  error?: string | null;
  warning?: string | null;
  turnUsage?: TurnUsage;
  composerDisabled?: boolean;
  // why the user can't send now, example: the agent works in another topic
  busyStatus?: string;
  showPreparingStatus?: boolean;
  // false: not sent, keep the text and the files in the input box
  onSend: (draft: string, attachedFiles: AttachedFile[]) => boolean;
  onStop: () => void;
  onErrorClose?: () => void;
  onApprovePlan?: (approved: boolean) => void;
  emptyState?: React.ReactNode;
  contextBar?: React.ReactNode;
  extraActions?: React.ReactNode;
  // history paging: older messages exist, one page is loading, load the next
  hasOlderMessages?: boolean;
  isLoadingOlder?: boolean;
  onLoadOlder?: () => void;
  // the whole history is shown: mark the start of the conversation
  showConversationStart?: boolean;
};

const AgentChatView = ({
  messages,
  loading,
  error,
  warning,
  turnUsage,
  composerDisabled,
  busyStatus,
  showPreparingStatus,
  onSend,
  onStop,
  onErrorClose,
  onApprovePlan,
  emptyState,
  contextBar,
  extraActions,
  hasOlderMessages,
  isLoadingOlder,
  onLoadOlder,
  showConversationStart,
}: Props) => {
  const { translate } = useTranslation();
  const { saveClipboardImage } = useSaveClipboardImage();

  const [draftMessage, setDraftMessage] = useState("");
  const attachedFilesRef = useRef<AttachedFile[]>([]);
  const tempFilesToDeleteRef = useRef<string[]>([]);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [isDragOverAgent, setIsDragOverAgent] = useState(false);
  const [secretWarning, setSecretWarning] = useState(false);
  const secretWarningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const conversationEndRef = useRef<HTMLDivElement | null>(null);
  const planReviewRef = useRef<HTMLDivElement | null>(null);
  const prevMessagesLenRef = useRef<number>(0);
  const prevHasPlanReviewRef = useRef(false);
  const prevLoadingRef = useRef(false);
  const conversationClearedRef = useRef(false);
  const isInitialMountRef = useRef(true);
  const firstMessage = messages[0];
  const {
    scrollerRef,
    onScroll: onConversationScroll,
    isAtBottom,
    isAtBottomRef,
    hasNewBelow,
    setHasNewBelow,
    markAtBottom,
    consumePrepend,
  } = useChatScroll({
    firstKey: firstMessage ? firstMessage.key || `${firstMessage.role}-0` : "",
    listVersion: messages,
    hasOlderMessages,
    isLoadingOlder,
    onLoadOlder,
    // not while the first scroll to the bottom is still settling
    isPrefetchReady: () => !isInitialMountRef.current,
  });

  const deleteTempFile = (filePath: string) => {
    if (typeof window !== "undefined" && window?.electron) {
      window.electron.send(MESSAGE.DELETE_TEMP_FILE, { path: filePath });
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = event.clipboardData?.items;
    if (!items) {
      return;
    }
    for (const item of Array.from(items)) {
      if (!item.type.startsWith("image/")) {
        continue;
      }
      const file = item.getAsFile();
      if (!file) {
        continue;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = reader.result as string;
        const base64 = dataUrl.split(",")[1];
        const mimeType = item.type;
        const attached = await saveClipboardImage(base64, mimeType, dataUrl);
        if (attached) {
          setAttachedFiles((prev) => [...prev, attached]);
        }
      };
      reader.readAsDataURL(file);
      break;
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files?.length) {
      return;
    }
    const next = Array.from(files).map(fileToAttached);
    setAttachedFiles((prev) => [...prev, ...next]);
    event.target.value = "";
  };

  const handleAddFilesClick = () => {
    if (typeof window !== "undefined" && window.electron) {
      window.electron.send(MESSAGE.CHOOSE_FILE, {
        multiple: true,
        filters: [
          { name: "All Files", extensions: ["*"] },
          {
            name: "Images",
            extensions: ["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg"],
          },
          { name: "Documents", extensions: ["pdf", "txt", "md"] },
        ],
      });
      let unsubscribeChooseFile: (() => void) | undefined;
      const handleRes = (
        _event: unknown,
        data: {
          data: Array<{ path: string; name: string; extension: string }> | null;
        },
      ) => {
        unsubscribeChooseFile?.();
        const list = data?.data || [];
        if (list.length) {
          const newFiles = list.map(fileInfoToAttached);
          setAttachedFiles((prev) => [...prev, ...newFiles]);
          const imagePaths = newFiles
            .filter((f) => f.type === "image")
            .map((f) => f.path);
          if (imagePaths.length && window.electron) {
            let pending = imagePaths.length;
            let unsubscribeDataUrl: (() => void) | undefined;
            const onDataUrl = (
              _ev: unknown,
              res: { path: string; dataUrl: string | null },
            ) => {
              if (res.dataUrl) {
                setAttachedFiles((prev) =>
                  prev.map((fileItem) =>
                    fileItem.path === res.path
                      ? { ...fileItem, previewUrl: res.dataUrl! }
                      : fileItem,
                  ),
                );
              }
              pending -= 1;
              if (pending <= 0) {
                unsubscribeDataUrl?.();
              }
            };
            unsubscribeDataUrl = window.electron.on(
              MESSAGE.READ_FILE_AS_DATA_URL_RES,
              onDataUrl,
            );
            imagePaths.forEach((p) =>
              window.electron.send(MESSAGE.READ_FILE_AS_DATA_URL, { path: p }),
            );
          }
        }
      };
      unsubscribeChooseFile = window.electron.on(
        MESSAGE.CHOOSE_FILE_RES,
        handleRes,
      );
      return;
    }
    fileInputRef.current?.click();
  };

  const onAgentViewDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setIsDragOverAgent(true);
  };

  const onAgentViewDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOverAgent(false);
    }
  };

  const onAgentViewDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverAgent(false);
    const files = e.dataTransfer.files;
    if (!files?.length) {
      return;
    }
    const next = Array.from(files).map(fileToAttached);
    setAttachedFiles((prev) => [...prev, ...next]);
  };

  const cleanupFile = (fileItem: AttachedFile) => {
    if (fileItem?.previewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(fileItem.previewUrl);
    }
    if (fileItem?.isTemp) {
      deleteTempFile(fileItem.path);
    }
  };

  const removeAttachedFile = (fileId: string) => {
    setAttachedFiles((prev) =>
      prev.map((fileItem) =>
        fileItem.id === fileId ? { ...fileItem, isRemoving: true } : fileItem,
      ),
    );

    setTimeout(() => {
      const removed = attachedFilesRef.current.find(
        (fileItem) => fileItem.id === fileId,
      );
      if (removed) {
        cleanupFile(removed);
      }
      setAttachedFiles((prev) =>
        prev.filter((fileItem) => fileItem.id !== fileId),
      );
    }, LEAVE_DURATION);
  };

  const clearAttachedFiles = () => {
    setAttachedFiles((prev) => {
      prev.forEach((fileItem) => {
        if (fileItem?.previewUrl?.startsWith("blob:")) {
          URL.revokeObjectURL(fileItem.previewUrl);
        }
        if (fileItem?.isTemp) {
          tempFilesToDeleteRef.current.push(fileItem.path);
        }
      });
      return [];
    });
  };

  useEffect(() => {
    if (!loading) {
      tempFilesToDeleteRef.current.forEach(deleteTempFile);
      tempFilesToDeleteRef.current = [];
    }
  }, [loading]);

  useEffect(() => {
    return () => {
      attachedFilesRef.current.forEach(cleanupFile);
      tempFilesToDeleteRef.current.forEach(deleteTempFile);
      tempFilesToDeleteRef.current = [];
      if (secretWarningTimerRef.current) {
        clearTimeout(secretWarningTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    attachedFilesRef.current = attachedFiles;
  }, [attachedFiles]);

  const onJumpToLatest = () => {
    markAtBottom();
    conversationEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  };

  useEffect(() => {
    const currentLen = messages.length;

    // older history was prepended: the view stays put, nothing to follow
    if (consumePrepend()) {
      prevMessagesLenRef.current = currentLen;
      prevLoadingRef.current = loading;
      return;
    }

    if (isInitialMountRef.current) {
      if (currentLen > 0) {
        conversationEndRef.current?.scrollIntoView({ block: "end" });

        setTimeout(() => {
          isInitialMountRef.current = false;
        }, 500);
      }
      prevMessagesLenRef.current = currentLen;
      prevLoadingRef.current = loading;
      return;
    }

    if (currentLen === 0 && prevMessagesLenRef.current > 0) {
      conversationClearedRef.current = true;
    }

    const justFinished = prevLoadingRef.current && !loading;
    const isNewMessage = currentLen > prevMessagesLenRef.current;
    const isOwnMessage =
      isNewMessage && isUserMessage(messages[currentLen - 1]?.role || "");

    // the reader is scrolled up: don't pull them down
    if (
      !isAtBottomRef.current &&
      !isOwnMessage &&
      !conversationClearedRef.current
    ) {
      if (isNewMessage || justFinished) {
        setHasNewBelow(true);
      }
      prevMessagesLenRef.current = currentLen;
      prevLoadingRef.current = loading;
      return;
    }
    if (isOwnMessage && !isAtBottomRef.current) {
      markAtBottom();
    }

    if (currentLen > prevMessagesLenRef.current) {
      if (conversationClearedRef.current) {
        conversationEndRef.current?.scrollIntoView({ block: "end" });
      } else {
        conversationEndRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      }
      conversationClearedRef.current = false;
    } else if (loading) {
      conversationEndRef.current?.scrollIntoView({
        behavior: "instant",
        block: "end",
      });
    } else if (justFinished) {
      conversationEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }

    prevMessagesLenRef.current = currentLen;
    prevLoadingRef.current = loading;
  }, [messages, loading]);

  useEffect(() => {
    const handleChartReady = () => {
      if (isInitialMountRef.current) {
        conversationEndRef.current?.scrollIntoView({ block: "end" });
        return;
      }
      if (!isAtBottomRef.current) {
        return;
      }
      conversationEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    };
    window.addEventListener("chart-ready", handleChartReady);
    return () => window.removeEventListener("chart-ready", handleChartReady);
  }, []);

  useEffect(() => {
    if (hasPlanReview && !prevHasPlanReviewRef.current) {
      planReviewRef.current?.scrollIntoView(
        isInitialMountRef.current
          ? { block: "nearest" }
          : { behavior: "smooth", block: "nearest" },
      );
    }
    prevHasPlanReviewRef.current = hasPlanReview;
  }, [messages]);

  const globalExtractWebStateMap = useMemo(() => {
    const map = new Map<string, ToolCallStateStatus>();
    for (const msg of messages) {
      if (!msg.toolCalls) {
        continue;
      }

      for (const toolCall of msg.toolCalls) {
        if (toolCall.toolName !== TOOL_KEYS.WEB_EXTRACT_TAVILY) {
          continue;
        }
        parseWebSearchResultItems(
          toolCall.toolName,
          toolCall.result,
          toolCall.input,
        ).forEach((item) => {
          map.set(normalizeUrl(item.url), toolCall.state);
        });
      }
    }
    return map;
  }, [messages]);

  const handleSend = () => {
    const trimmed = draftMessage.trim();
    if (!trimmed) {
      return;
    }

    if (hasSecret(trimmed)) {
      setSecretWarning(true);
      if (secretWarningTimerRef.current) {
        clearTimeout(secretWarningTimerRef.current);
      }
      secretWarningTimerRef.current = setTimeout(() => {
        setSecretWarning(false);
        secretWarningTimerRef.current = null;
      }, 6000);
    }

    const listFileToSend = attachedFiles.filter(
      (fileItem) => !fileItem.isRemoving,
    );
    const isSent = onSend(trimmed, listFileToSend);
    if (!isSent) {
      return;
    }
    setDraftMessage("");
    clearAttachedFiles();
  };

  const renderMessages = () => {
    const getDateSeparator = createDateSeparatorTracker(translate);
    return messages.map((msg, index) => {
      const messageKey = msg.key || `${msg.role}-${index}`;
      const dateSeparator = getDateSeparator(msg);

      if (msg.planReview) {
        return (
          <div
            key={messageKey}
            className="message"
            ref={planReviewRef}
            data-message-key={messageKey}
          >
            <PlanReview
              plan={msg.planReview.plan}
              onApprove={() => onApprovePlan?.(true)}
              onReject={() => onApprovePlan?.(false)}
            />
          </div>
        );
      }

      return (
        <Fragment key={messageKey}>
          {dateSeparator}
          <ChatMessage
            message={msg}
            messageKey={messageKey}
            isTimeOnly
            extractWebStateMap={globalExtractWebStateMap}
          />
        </Fragment>
      );
    });
  };

  const hasPlanReview = messages.some((msg) => !!msg.planReview);
  const showEmptyState = Boolean(emptyState) && messages.length === 0;

  const userMessageHistory = useMemo(
    () =>
      messages
        .filter((msg) => msg.role === ChatRole.HUMAN || msg.role === "user")
        .map((msg) => msg.content)
        .filter(Boolean),
    [messages],
  );

  return (
    <AgentChatViewWrapper
      onDragOver={onAgentViewDragOver}
      onDragLeave={onAgentViewDragLeave}
      onDrop={onAgentViewDrop}
    >
      {isDragOverAgent && (
        <DropOverlay>{translate("agent.dropFilesHere")}</DropOverlay>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,.txt,.md"
        className="hidden-file-input"
        onChange={handleFileSelect}
      />

      {error && (
        <Alert
          type="error"
          title={error}
          showIcon
          closable={{ onClose: onErrorClose }}
          className="error-alert"
        />
      )}

      <div className="conversation-area">
        <div
          className="conversation"
          ref={scrollerRef}
          onScroll={onConversationScroll}
        >
          {showEmptyState ? (
            emptyState
          ) : (
            <Fragment>
              {showConversationStart && (
                <div className="conversation-start">
                  {translate("agent.chat.beginningOfConversation")}
                </div>
              )}
              {renderMessages()}
              <div ref={conversationEndRef} />
            </Fragment>
          )}
        </div>

        {isLoadingOlder && (
          <div className="older-loading">
            <LoadingDots />
          </div>
        )}

        {!isAtBottom && !showEmptyState && (
          <div
            className="jump-to-latest"
            onClick={onJumpToLatest}
            title={translate("agent.chat.jumpToLatest")}
          >
            <DownArrowIcon width={14} height={14} />
            {hasNewBelow && <span className="new-dot" />}
          </div>
        )}
      </div>

      <div className="composer">
        {showPreparingStatus && (
          <ComposerStatus>
            <LoadingDots />
            <span>{translate("agent.preparingAgent")}</span>
          </ComposerStatus>
        )}

        {busyStatus && (
          <ComposerStatus>
            <LoadingDots />
            <span>{busyStatus}</span>
          </ComposerStatus>
        )}

        {hasPlanReview && (
          <ComposerStatus>
            <LoadingDots />
            <span>{translate("agent.waitingForApproval")}</span>
          </ComposerStatus>
        )}

        <ComposerMeta>
          {turnUsage && <TokenUsageBadge turnUsage={turnUsage} />}

          {secretWarning && (
            <SecretWarning>
              <span>{translate("agent.secretDetectedWarning")}</span>
            </SecretWarning>
          )}

          {warning && (
            <SecretWarning>
              <span>{warning}</span>
            </SecretWarning>
          )}
        </ComposerMeta>

        <ChatComposer
          value={draftMessage}
          onChange={setDraftMessage}
          onSend={handleSend}
          onStop={onStop}
          loading={loading}
          disabled={composerDisabled}
          attachedFiles={attachedFiles}
          onAddFiles={handleAddFilesClick}
          onRemoveFile={removeAttachedFile}
          onPaste={handlePaste}
          messageHistory={userMessageHistory}
          contextBar={contextBar}
          extraActions={extraActions}
        />
      </div>
    </AgentChatViewWrapper>
  );
};

export default AgentChatView;
export type { DisplayMessage, AttachedFile };
