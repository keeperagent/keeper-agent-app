import { useRef } from "react";
import { Input, Tooltip } from "antd";
import { useTranslation } from "@/hook/useTranslation";
import { ArrowUpIcon, PaperClipIcon, ReloadIcon } from "@/component/Icon";
import { StopButton } from "@/component/Button";
import AttachedFiles, { type AttachedFile } from "../AttachedFiles";
import { ChatComposerWrapper } from "./style";

const { TextArea } = Input;

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  onReset?: () => void;
  loading: boolean;
  disabled?: boolean;
  canReset?: boolean;
  attachedFiles?: AttachedFile[];
  onAddFiles?: () => void;
  onRemoveFile?: (fileId: string) => void;
  onPaste?: (event: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  messageHistory?: string[];
  // shown above the text, example: the chain and wallets of the agent
  contextBar?: React.ReactNode;
  // shown next to the attach button, example: the agent picker
  extraActions?: React.ReactNode;
};

const ChatComposer = ({
  value,
  onChange,
  onSend,
  onStop,
  onReset,
  loading,
  disabled,
  canReset,
  attachedFiles = [],
  onAddFiles,
  onRemoveFile,
  onPaste,
  messageHistory = [],
  contextBar,
  extraActions,
}: Props) => {
  const { translate } = useTranslation();
  const historyIndexRef = useRef<number>(-1); // -1 = not navigating history
  const draftRef = useRef<string>("");
  const textareaRef = useRef<any>(null);
  const attachButtonRef = useRef<HTMLButtonElement>(null);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      historyIndexRef.current = -1;
      onSend();
      return;
    }

    if (event.key === "ArrowUp" && messageHistory.length > 0) {
      // Only navigate when cursor is at the very beginning, first press moves cursor there
      if (event.currentTarget.selectionStart !== 0) {
        return;
      }
      event.preventDefault();
      if (historyIndexRef.current === -1) {
        draftRef.current = value;
      }
      const nextIndex =
        historyIndexRef.current === -1
          ? messageHistory.length - 1
          : Math.max(0, historyIndexRef.current - 1);

      historyIndexRef.current = nextIndex;
      onChange(messageHistory[nextIndex]);
      moveCursor("start");
      return;
    }

    if (event.key === "ArrowDown" && historyIndexRef.current !== -1) {
      // Only navigate when cursor is at the very end, first press moves cursor there
      if (
        event.currentTarget.selectionStart !== event.currentTarget.value.length
      ) {
        return;
      }
      event.preventDefault();
      const nextIndex = historyIndexRef.current + 1;
      if (nextIndex >= messageHistory.length) {
        historyIndexRef.current = -1;
        onChange(draftRef.current);
        moveCursor("end");
      } else {
        historyIndexRef.current = nextIndex;
        onChange(messageHistory[nextIndex]);
        moveCursor("end");
      }
      return;
    }
  };

  const moveCursor = (position: "start" | "end") => {
    requestAnimationFrame(() => {
      const el = textareaRef.current?.resizableTextArea?.textArea as
        | HTMLTextAreaElement
        | undefined;
      if (!el) {
        return;
      }
      const pos = position === "start" ? 0 : el.value.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const isSendDisabled = disabled || loading || value.trim().length === 0;

  return (
    <ChatComposerWrapper>
      <div className={disabled ? "box disabled" : "box"}>
        {contextBar}

        {onRemoveFile && (
          <AttachedFiles
            files={attachedFiles}
            onRemove={onRemoveFile}
            attachButtonRef={attachButtonRef}
          />
        )}

        <TextArea
          ref={textareaRef}
          value={value}
          onChange={(event) => {
            historyIndexRef.current = -1;
            onChange(event.target.value || "");
          }}
          onKeyDown={handleKeyDown}
          onPaste={onPaste}
          placeholder={translate("agent.askMeAnything")}
          disabled={disabled}
          className="custom-input"
          autoSize={{ minRows: 2, maxRows: 10 }}
        />

        <div className="toolbar">
          <div className="toolbar-start">
            {onAddFiles && (
              <Tooltip title={translate("agent.addFilesOrPhotos")}>
                <button
                  ref={attachButtonRef}
                  type="button"
                  className="round-button attach"
                  onClick={onAddFiles}
                  aria-label={translate("agent.addFilesOrPhotos")}
                >
                  <PaperClipIcon width={15} height={15} color="currentColor" />
                </button>
              </Tooltip>
            )}

            {extraActions}
          </div>

          <div className="toolbar-end">
            {onReset && canReset && (
              <Tooltip title={translate("agent.reset")}>
                <button
                  type="button"
                  className="round-button reset"
                  onClick={onReset}
                  disabled={disabled || loading}
                  aria-label={translate("agent.reset")}
                >
                  <ReloadIcon width={14} height={14} color="currentColor" />
                </button>
              </Tooltip>
            )}

            {loading ? (
              <StopButton label={translate("agent.stop")} onClick={onStop} />
            ) : (
              <button
                type="button"
                className="round-button send"
                onClick={onSend}
                disabled={isSendDisabled}
                aria-label={translate("agent.send")}
              >
                <ArrowUpIcon width={16} height={16} color="currentColor" />
              </button>
            )}
          </div>
        </div>
      </div>
    </ChatComposerWrapper>
  );
};

export default ChatComposer;
