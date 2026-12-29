import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const SkeletonWrapper = styled.div<{
  $isVisible: boolean;
  $hasPadding: boolean;
}>`
  position: absolute;
  inset: 0;
  padding: ${({ $hasPadding }) => ($hasPadding ? "1.2rem 0.8rem 0" : 0)};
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
`;
