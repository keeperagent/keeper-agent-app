import { Fragment } from "react";
import SkeletonBar from "@/component/SkeletonBar";
import { CardWrapper } from "./style";

const CARDS = [
  { nameWidth: "45%", descriptionWidth: "80%" },
  { nameWidth: "60%", descriptionWidth: "65%" },
  { nameWidth: "35%", descriptionWidth: "90%" },
  { nameWidth: "55%", descriptionWidth: "70%" },
  { nameWidth: "40%", descriptionWidth: "85%" },
  { nameWidth: "50%", descriptionWidth: "60%" },
];

type IProps = {
  isMcp?: boolean; // an MCP card also has a command and a status
};

// the same shape as McpServerItem and AgentSkillItem, inside their ".list-item"
const CardSkeleton = (props: IProps) => {
  const { isMcp } = props;

  return (
    <Fragment>
      {CARDS.map((card, index) => (
        <CardWrapper key={index}>
          <div className="item-header">
            <div className="item-dots">
              <SkeletonBar className="item-dot" />
              <SkeletonBar className="item-dot" />
              <SkeletonBar className="item-dot" />
            </div>
            <SkeletonBar className="switch" />
          </div>

          <div className="item-body">
            <SkeletonBar className="name" style={{ width: card.nameWidth }} />
            <SkeletonBar className="line" />
            <SkeletonBar
              className="line"
              style={{ width: card.descriptionWidth }}
            />
            {isMcp && <SkeletonBar className="command" />}
            {isMcp && <SkeletonBar className="status" />}
          </div>

          <div className="item-footer">
            <SkeletonBar className="line updated" />
            <div className="item-actions">
              <SkeletonBar className="button" />
              <SkeletonBar className="button" />
            </div>
          </div>
        </CardWrapper>
      ))}
    </Fragment>
  );
};

export default CardSkeleton;
