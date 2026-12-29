import styled from "styled-components";
import { ITheme } from "@/style/theme";

const ScreenCaptureWrapper = styled.div`
  .title {
    font-size: 1.4rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }
`;

export { ScreenCaptureWrapper };
