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

export const SkeletonWrapper = styled.div<{ $isVisible: boolean }>`
  --bar-color: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  --shine-color: color-mix(
    in srgb,
    ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 12%,
    transparent
  );
  position: absolute;
  inset: 0;
  padding: 1.2rem 0.8rem 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
  border-radius: 12px;
  background: ${({ theme }: { theme: ITheme }) => theme?.colorBgPrimary};
  pointer-events: none;
  opacity: ${({ $isVisible }) => ($isVisible ? 1 : 0)};
  visibility: ${({ $isVisible }) => ($isVisible ? "visible" : "hidden")};
  transition:
    opacity 0.3s ease,
    visibility 0.3s ease;

  .skeleton-line {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 1.2rem;
  }

  .skeleton-bar {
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
  }

  .skeleton-tab {
    width: 9rem;
    height: 2.4rem;
  }

  .skeleton-box {
    flex: 1;
    height: 5rem;
  }

  .skeleton-logo {
    flex-shrink: 0;
    width: 2.8rem;
    height: 2.8rem;
  }

  .skeleton-header {
    flex-shrink: 0;
    height: 3.6rem;
  }

  .skeleton-space {
    flex: 1;
  }

  .skeleton-number {
    width: 9%;
  }

  .skeleton-chart {
    flex: 1;
  }
`;
