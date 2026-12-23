import { SparkleIcon } from "@/component/Icon";
import { useTranslation } from "@/hook";
import { StartScreenWrapper } from "./style";

type IProps = {
  isCanvasEmpty: boolean;
  hasSelection: boolean;
  onPick: (text: string) => void;
};

const CREATE_STARTER_KEYS = [
  "workflowAgent.ideaSwap",
  "workflowAgent.ideaTransfer",
  "workflowAgent.ideaCheckIn",
  "workflowAgent.ideaPriceAlert",
];
const EDIT_STARTER_KEYS = [
  "workflowAgent.starterExplain",
  "workflowAgent.starterAddStep",
  "workflowAgent.starterFixError",
];
const SELECTION_STARTER_KEYS = [
  "workflowAgent.starterExplainSelected",
  "workflowAgent.starterChangeSelected",
];

const getStarterKeys = (isCanvasEmpty: boolean, hasSelection: boolean) => {
  if (isCanvasEmpty) {
    return CREATE_STARTER_KEYS;
  }
  if (hasSelection) {
    return SELECTION_STARTER_KEYS;
  }
  return EDIT_STARTER_KEYS;
};

const StartScreen = (props: IProps) => {
  const { isCanvasEmpty, hasSelection, onPick } = props;
  const { translate } = useTranslation();

  let title = translate("workflowAgent.emptyEditTitle");
  let subtitle = translate("workflowAgent.emptyEditText");
  if (isCanvasEmpty) {
    title = translate("workflowAgent.describeLabel");
    subtitle = translate("workflowAgent.orDragHint");
  } else if (hasSelection) {
    subtitle = translate("workflowAgent.emptySelectionText");
  }

  return (
    <StartScreenWrapper>
      <div className="hero">
        <SparkleIcon className="icon" width={28} height={28} />
        <div className="title">{title}</div>
        <div className="subtitle">{subtitle}</div>
      </div>

      <div className="starters">
        {getStarterKeys(isCanvasEmpty, hasSelection).map((starterKey) => (
          <button
            type="button"
            key={starterKey}
            className="starter"
            onClick={() => onPick(translate(starterKey))}
          >
            {translate(starterKey)}
          </button>
        ))}
      </div>
    </StartScreenWrapper>
  );
};

export default StartScreen;
