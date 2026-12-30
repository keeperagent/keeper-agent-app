import { Fragment } from "react";
import SkeletonBar from "@/component/SkeletonBar";
import { CardWrapper } from "./style";

const CARDS = [
  { nameWidth: "40%", descriptionWidth: "70%" },
  { nameWidth: "55%", descriptionWidth: "85%" },
  { nameWidth: "35%", descriptionWidth: "60%" },
  { nameWidth: "50%", descriptionWidth: "75%" },
  { nameWidth: "45%", descriptionWidth: "90%" },
  { nameWidth: "60%", descriptionWidth: "65%" },
];

const ProfileCardSkeleton = () => (
  <Fragment>
    {CARDS.map((card, index) => (
      <CardWrapper key={index}>
        <div className="item-dots-row">
          <div className="item-dots">
            <SkeletonBar className="item-dot" />
            <SkeletonBar className="item-dot" />
            <SkeletonBar className="item-dot" />
          </div>
        </div>

        <div className="item-top-bar">
          <SkeletonBar className="name" style={{ width: card.nameWidth }} />
          <SkeletonBar className="status" />
        </div>

        <div className="item-center">
          <SkeletonBar className="provider" />
          <SkeletonBar className="description" />
          <SkeletonBar
            className="description"
            style={{ width: card.descriptionWidth }}
          />
          <div className="item-stats">
            <SkeletonBar className="stat" />
            <SkeletonBar className="stat" />
            <SkeletonBar className="stat" />
          </div>
        </div>

        <div className="item-bottom-bar">
          <SkeletonBar className="updated" />
          <div className="item-actions">
            <SkeletonBar className="button" />
            <SkeletonBar className="button" />
          </div>
        </div>
      </CardWrapper>
    ))}
  </Fragment>
);

export default ProfileCardSkeleton;
