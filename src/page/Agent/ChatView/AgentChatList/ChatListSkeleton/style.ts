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

export const ChatListSkeletonWrapper = styled.div`
  pointer-events: none;

  .agent-item__name {
    flex: 1;
  }

  .skeleton-bar {
    display: inline-block;
    height: 0.9em;
    max-width: 100%;
    vertical-align: middle;
    border-radius: 0.4rem;
    background: linear-gradient(
      90deg,
      ${({ theme }: { theme: ITheme }) => theme?.colorBgTransparent} 25%,
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle} 50%,
      ${({ theme }: { theme: ITheme }) => theme?.colorBgTransparent} 75%
    );
    background-size: 200% 100%;
    animation: ${shimmer} 1.4s ease-in-out infinite;
  }

  .skeleton-bar--time {
    width: 3.6rem;
  }
`;
