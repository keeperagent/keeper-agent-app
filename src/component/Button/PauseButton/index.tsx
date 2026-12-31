import { useTranslation } from "@/hook";
import RollingLabel from "../RollingLabel";
import { PauseButtonWrapper } from "./style";

interface PauseButtonProps {
  isVisible: boolean;
  isPaused: boolean; // the user pressed Pause, some profiles can still work
  stoppedPercent: number; // how many profiles stopped already, 0 -> 100
  onPause: () => void;
  onContinue: () => void;
}

enum PauseStatus {
  RUNNING = "running",
  PAUSING = "pausing",
  PAUSED = "paused",
}

const LABEL_KEYS = {
  [PauseStatus.RUNNING]: "workflow.pause",
  [PauseStatus.PAUSING]: "workflow.pausing",
  [PauseStatus.PAUSED]: "workflow.continue",
};

const LIST_STATUS = Object.values(PauseStatus);

const getStatus = (isPaused: boolean, stoppedPercent: number): PauseStatus => {
  if (!isPaused) {
    return PauseStatus.RUNNING;
  }
  return stoppedPercent < 100 ? PauseStatus.PAUSING : PauseStatus.PAUSED;
};

const PauseButton = (props: PauseButtonProps) => {
  const { isVisible, isPaused, stoppedPercent, onPause, onContinue } = props;
  const { translate } = useTranslation();
  const status = getStatus(isPaused, stoppedPercent);

  return (
    <PauseButtonWrapper className={isVisible ? "visible" : ""}>
      <button
        type="button"
        className={status}
        aria-label={translate(LABEL_KEYS[status])}
        onClick={isPaused ? onContinue : onPause}
      >
        <span
          className="fill"
          style={{ transform: `scaleX(${stoppedPercent / 100})` }}
        />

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
      </button>
    </PauseButtonWrapper>
  );
};

export default PauseButton;
