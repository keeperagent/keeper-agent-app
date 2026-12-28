import { useEffect, useState } from "react";
import RealtimeIndicator from "@/component/RealtimeIndicator";
import { IAgentTaskBoard } from "@/electron/type";
import { formatTime } from "@/service/util";

const REFRESH_TIME_MS = 10_000;

type IProps = {
  taskBoard: IAgentTaskBoard;
};

// it has its own timer so the board does not render again
const LastUpdated = (props: IProps) => {
  const { taskBoard } = props;
  const [text, setText] = useState("just now");

  useEffect(() => {
    const updatedAt = Date.now();
    setText(formatTime(updatedAt));
    const timer = setInterval(
      () => setText(formatTime(updatedAt)),
      REFRESH_TIME_MS,
    );
    return () => clearInterval(timer);
  }, [taskBoard]);

  return <RealtimeIndicator text={`Last updated: ${text}`} />;
};

export default LastUpdated;
