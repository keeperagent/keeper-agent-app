import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";

const comeUp = keyframes`
  from { transform: translateY(100%); opacity: 0; }
  to   { transform: translateY(0); opacity: 1; }
`;

const goUp = keyframes`
  from { transform: translateY(0); opacity: 1; }
  to   { transform: translateY(-100%); opacity: 0; }
`;

const Wrapper = styled.div<{ $isExpanded: boolean }>`
  min-width: 0;

  .step-line {
    width: 100%;
    padding: 0;
    text-align: left;
    cursor: pointer;
    border: none;
    border-radius: 0.4rem;
    background: transparent;

    &:focus-visible {
      outline: 2px solid var(--color-primary-light);
    }
  }

  .step-label {
    flex-shrink: 0;
  }

  .step-line .error-mark {
    flex-shrink: 0;
    font-size: 1.4rem;
    line-height: 1.8rem;
  }

  .step-arrow {
    flex-shrink: 0;
    fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    transform: rotate(${({ $isExpanded }) => ($isExpanded ? "90deg" : "0deg")});
    transition: transform 0.2s ease;
  }

  .step-detail {
    display: grid;
    grid-template-rows: ${({ $isExpanded }) => ($isExpanded ? "1fr" : "0fr")};
    transition: grid-template-rows 0.2s ease;
  }

  .step-detail-inner {
    min-height: 0;
    overflow: hidden;
  }

  .step-detail-line {
    display: flex;
    gap: 0.8rem;
    font-size: 1.1rem;
    line-height: 2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};

    &:first-child {
      margin-top: 0.4rem;
    }
  }

  .step-path {
    min-width: 0;
    word-break: break-all;
  }

  .step-detail-error {
    color: var(--color-error, #ff4d4f);
  }

  @media (prefers-reduced-motion: reduce) {
    .step-arrow,
    .step-detail {
      transition: none;
    }
  }
`;

const RollingWrapper = styled.span`
  position: relative;
  min-width: 0;
  margin-left: 0.5rem;
  display: block;
  overflow: hidden;
  font-size: 1.15rem;
  line-height: 1.8rem;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};

  .roll-text {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .roll-new {
    animation: ${comeUp} 0.3s ease;
  }

  .roll-old {
    position: absolute;
    inset: 0;
    animation: ${goUp} 0.3s ease forwards;
  }

  @media (prefers-reduced-motion: reduce) {
    .roll-new {
      animation: none;
    }

    .roll-old {
      display: none;
    }
  }
`;

export { Wrapper, RollingWrapper };
