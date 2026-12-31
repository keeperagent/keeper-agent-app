import { useTranslation } from "@/hook";
import RollingLabel from "../RollingLabel";
import { PlayButtonWrapper } from "./style";

interface PlayButtonProps {
  isRunning: boolean;
  isPending: boolean; // it starts or stops now
  onStart: () => void;
  onStop: () => void;
}

enum PlayStatus {
  IDLE = "idle",
  STARTING = "starting",
  RUNNING = "running",
  STOPPING = "stopping",
}

const LABEL_KEYS = {
  [PlayStatus.IDLE]: "workflow.play",
  [PlayStatus.STARTING]: "workflow.starting",
  [PlayStatus.RUNNING]: "workflow.stop",
  [PlayStatus.STOPPING]: "workflow.stopping",
};

const LIST_STATUS = Object.values(PlayStatus);

const getStatus = (isRunning: boolean, isPending: boolean): PlayStatus => {
  if (isRunning) {
    return isPending ? PlayStatus.STOPPING : PlayStatus.RUNNING;
  }
  return isPending ? PlayStatus.STARTING : PlayStatus.IDLE;
};

const PlayButton = (props: PlayButtonProps) => {
  const { isRunning, isPending, onStart, onStop } = props;
  const { translate } = useTranslation();
  const status = getStatus(isRunning, isPending);

  const onClick = () => {
    if (isPending) {
      return;
    }
    if (isRunning) {
      onStop();
    } else {
      onStart();
    }
  };

  return (
    <PlayButtonWrapper
      type="button"
      className={status}
      aria-label={translate(LABEL_KEYS[status])}
      onClick={onClick}
    >
      <span className="icon">
        <i />
        <i />
      </span>

      <RollingLabel
        listText={LIST_STATUS.map((labelStatus) =>
          translate(LABEL_KEYS[labelStatus]),
        )}
        activeIndex={LIST_STATUS.indexOf(status)}
      />
    </PlayButtonWrapper>
  );
};

export default PlayButton;
