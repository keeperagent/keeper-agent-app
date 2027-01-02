import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const AlignmentGuidesWrapper = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 5;

  .guide {
    position: absolute;
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorAlignmentLine};
  }

  .vertical {
    top: 0;
    bottom: 0;
    width: 1px;
  }

  .horizontal {
    left: 0;
    right: 0;
    height: 1px;
  }
`;
