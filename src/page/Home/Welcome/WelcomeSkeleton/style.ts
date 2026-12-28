import styled from "styled-components";
import { cardBaseStyle } from "@/style/card";

const StepSkeletonWrapper = styled.div`
  ${cardBaseStyle}
  padding: 1.4rem 1.8rem;
  display: flex;
  align-items: center;
  gap: 1.4rem;

  .marker {
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 50%;
  }

  .title {
    width: 18rem;
  }
`;

export { StepSkeletonWrapper };
