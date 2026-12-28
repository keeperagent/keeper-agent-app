import _ from "lodash";
import SkeletonBar from "@/component/SkeletonBar";
import { StepSkeletonWrapper } from "./style";

const STEP_COUNT = 4;

const WelcomeSkeleton = () => (
  <div className="list-step">
    {_.times(STEP_COUNT, (index) => (
      <StepSkeletonWrapper key={index}>
        <SkeletonBar className="marker" />
        <SkeletonBar className="title" />
      </StepSkeletonWrapper>
    ))}
  </div>
);

export default WelcomeSkeleton;
