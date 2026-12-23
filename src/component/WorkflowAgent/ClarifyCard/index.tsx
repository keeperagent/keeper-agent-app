import { Button } from "antd";
import { useTranslation } from "@/hook";
import MarkdownContent from "@/component/MarkdownContent";
import type { AskUserInput } from "@/electron/workflowAgent/interaction/schemas";
import { ClarifyCardWrapper } from "./style";

type IProps = {
  request: AskUserInput;
  onCancel: () => void;
};

const ClarifyCard = (props: IProps) => {
  const { request, onCancel } = props;
  const { translate } = useTranslation();

  return (
    <ClarifyCardWrapper>
      <div className="card-header">
        <span className="card-title">
          {translate("workflowAgent.clarifyTitle")}
        </span>
      </div>

      <div className="card-body">
        <MarkdownContent content={request.questions} />

        <div className="actions">
          <Button size="small" onClick={onCancel}>
            {translate("cancel")}
          </Button>
        </div>
      </div>
    </ClarifyCardWrapper>
  );
};

export default ClarifyCard;
