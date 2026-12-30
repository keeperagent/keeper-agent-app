import { Button } from "antd";
import { useTranslation } from "@/hook";
import MarkdownContent from "@/component/MarkdownContent";
import { Wrapper } from "./style";

type Props = {
  plan: string;
  onApprove: () => void;
  onReject: () => void;
};

const PlanReview = ({ plan, onApprove, onReject }: Props) => {
  const { translate } = useTranslation();

  return (
    <Wrapper>
      <div className="plan-review-header">
        <span className="plan-review-icon">📋</span>

        <div className="plan-review-title-block">
          <div className="plan-review-title">
            {translate("agent.planReviewTitle")}
          </div>
          <div className="plan-review-desc">
            {translate("agent.planReviewDesc")}
          </div>
        </div>
      </div>

      <div className="plan-review-body">
        <div className="plan-review-plan-box">
          <MarkdownContent content={plan} />
        </div>
      </div>

      <div className="plan-review-actions">
        <Button danger size="small" onClick={onReject}>
          {translate("agent.planReject")}
        </Button>
        <Button type="primary" size="small" onClick={onApprove}>
          {translate("agent.planApprove")}
        </Button>
      </div>
    </Wrapper>
  );
};

export default PlanReview;
