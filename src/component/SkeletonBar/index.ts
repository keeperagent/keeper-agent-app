import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";

const shimmer = keyframes`
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: -100% 0;
  }
`;

const SkeletonBar = styled.div`
  --bar-color: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  --shine-color: color-mix(
    in srgb,
    ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 12%,
    transparent
  );
  height: 1.4rem;
  border-radius: 0.4rem;
  background: linear-gradient(
    90deg,
    var(--bar-color) 25%,
    var(--shine-color) 50%,
    var(--bar-color) 75%
  );
  background-size: 200% 100%;
  animation: ${shimmer} 1.4s ease-in-out infinite;
`;

export default SkeletonBar;
