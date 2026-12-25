import styled, { css } from "styled-components";

export const glassSurface = css`
  position: relative;
  overflow: hidden;
  isolation: isolate;
  border: none;
  color: #f4f4f5;
  background: linear-gradient(
    180deg,
    rgba(48, 48, 54, 0.92) 0%,
    rgba(38, 38, 42, 0.92) 100%
  );
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  backdrop-filter: blur(14px) saturate(140%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.06),
    0 0.2rem 0.8rem rgba(0, 0, 0, 0.35);

  & > * {
    position: relative;
    z-index: 1;
  }

  &.on-light {
    color: #3730a3;
    background: linear-gradient(
      180deg,
      rgba(79, 70, 229, 0.11) 0%,
      rgba(79, 70, 229, 0.17) 100%
    );
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.5),
      0 0.2rem 0.8rem rgba(20, 20, 30, 0.1);
  }
`;

export const GlassButtonWrapper = styled.button`
  ${glassSurface};
  cursor: pointer;

  &:hover {
    background: linear-gradient(
      180deg,
      rgba(58, 58, 64, 0.94) 0%,
      rgba(46, 46, 51, 0.94) 100%
    );
  }

  &.is-pressed {
    background: linear-gradient(
      180deg,
      rgba(32, 32, 36, 0.94) 0%,
      rgba(26, 26, 29, 0.94) 100%
    );
  }

  &:focus-visible {
    outline: 2px solid rgba(255, 255, 255, 0.6);
    outline-offset: 2px;
  }

  &.on-light {
    &:hover {
      background: linear-gradient(
        180deg,
        rgba(79, 70, 229, 0.15) 0%,
        rgba(79, 70, 229, 0.22) 100%
      );
    }

    &.is-pressed {
      background: linear-gradient(
        180deg,
        rgba(79, 70, 229, 0.22) 0%,
        rgba(79, 70, 229, 0.3) 100%
      );
    }

    &:focus-visible {
      outline-color: rgba(79, 70, 229, 0.6);
    }
  }
`;
