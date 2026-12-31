import { useState } from "react";
import { ArrowUpIcon } from "@/component/Icon";
import { SendButtonWrapper } from "./style";

type IProps = {
  isWorking: boolean; // the agent answers now, a click stops it
  disabled: boolean; // only for Send, Stop always works
  sendLabel: string;
  stopLabel: string;
  onSend: () => void;
  onStop: () => void;
};

// Send: the arrow flies up and the square of Stop comes from below. Then back
const SendButton = (props: IProps) => {
  const { isWorking, disabled, sendLabel, stopLabel, onSend, onStop } = props;
  // the mouse is still on the button after Send, so the square is not red yet
  const [isJustSent, setIsJustSent] = useState(false);

  const onClick = () => {
    if (isWorking) {
      onStop();
      return;
    }
    setIsJustSent(true);
    onSend();
  };

  const getClassName = () => {
    if (!isWorking) {
      return "";
    }
    return isJustSent ? "working" : "working can-hover";
  };

  return (
    <SendButtonWrapper
      type="button"
      className={getClassName()}
      disabled={!isWorking && disabled}
      aria-label={isWorking ? stopLabel : sendLabel}
      onClick={onClick}
      onMouseEnter={() => setIsJustSent(false)}
    >
      <span className="ring" />

      <span className="content">
        <span className="arrow">
          <ArrowUpIcon width={16} height={16} color="currentColor" />
        </span>
        <span className="square" />
      </span>
    </SendButtonWrapper>
  );
};

export default SendButton;
