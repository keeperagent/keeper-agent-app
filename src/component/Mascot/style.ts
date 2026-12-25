import styled from "styled-components";

export const MascotWrapper = styled.div`
  position: relative;
  flex-shrink: 0;

  .mascot-canvas {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    pointer-events: none;
  }
`;
