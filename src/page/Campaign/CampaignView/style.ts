import styled from "styled-components";
import { ITheme } from "@/style/theme";

const PageWrapper = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  font-size: 1.6rem;
  margin-top: var(--margin-top);

  & > div:first-of-type {
    margin-top: 0;
    margin-bottom: 2.4rem;
  }

  .heading {
    width: 100%;
    margin-bottom: var(--margin-bottom-large);
    display: flex;
    align-items: center;
    justify-content: flex-start;
  }

  .ant-badge-status-dot {
    width: 0.8rem !important;
    height: 0.8rem !important;
  }
`;

const ExpandRowWrapper = styled.div`
  .info {
    width: 100%;

    .item {
      margin-bottom: var(--margin-bottom);

      & > .label {
        margin-bottom: 0.7rem;
      }
    }

    .value.script {
      display: grid;
      grid-template-columns: 3.3rem calc(93rem - 3.3rem) auto 1fr;
      align-items: center;
      justify-items: start;

      .detail {
        max-width: 100%;
      }
    }

    .description {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }
  }

  .date {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .item {
    display: flex;
    flex-direction: column;
    width: 100%;

    &:not(:last-of-type) {
      margin-bottom: var(--margin-bottom);
    }

    .label {
      font-weight: 600;
      font-size: 1.2rem;
      margin-bottom: 0.2rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }

    .value {
      display: flex;
      align-items: flex-start;
      font-size: 1.2rem;
      width: 100%;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};

      &:not(:last-of-type) {
        margin-bottom: 0.7rem;
      }

      & > span {
        margin-left: 0.7rem;
      }

      .count {
        margin-right: 0.5rem;
        font-size: 1rem;
      }

      svg {
        width: 1.3rem;
        height: 1.3rem;
        min-width: 1.3rem;
        min-height: 1.3rem;
      }
    }
  }
`;

const ExpandIconWrapper = styled.div`
  cursor: pointer;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 2rem;
  width: 100%;
  overflow: hidden;

  svg {
    height: 1.5rem;
    width: 1.5rem;
    min-width: 1.5rem;
    min-height: 1.5rem;
  }
`;

const OptionWrapper = styled.div`
  padding-bottom: 0.5rem;
  cursor: pointer;

  &:hover {
    .name {
      color: var(--color-text-hover);
    }
  }

  .name {
    font-size: 1.3rem;
    font-weight: 500;
  }

  .description {
    font-size: 1rem;
    font-weight: 300;
  }

  .ant-badge-status-dot {
    width: 0.8rem !important;
    height: 0.8rem !important;
  }
`;

const IconWrapper = styled.span`
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;

  svg {
    width: 1.5rem;
    height: 1.5rem;
    min-width: 1.5rem;
    min-height: 1.5rem;
  }
`;

const LinkHoverWrapper = styled.span`
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;

  &:hover {
    .name {
      color: var(--color-text-hover);
    }
  }

  .name,
  .note {
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .note {
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

const RunResultWrapper = styled.span`
  white-space: nowrap;

  &.empty,
  .time {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .ant-badge {
    margin-right: 0.4rem;
  }
`;

const StatusLabelWrapper = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.8rem;

  .dot {
    flex-shrink: 0;
    width: 0.6rem;
    height: 0.6rem;
    border-radius: 50%;
  }

  .running {
    background: var(--ant-color-info);
  }

  .passed {
    background: var(--ant-color-success);
  }

  .some-failed {
    background: var(--ant-color-warning);
  }

  .failed {
    background: var(--ant-color-error);
  }

  .neutral {
    background: var(--ant-color-text-placeholder);
  }

  .empty {
    border: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

export {
  StatusLabelWrapper,
  RunResultWrapper,
  PageWrapper,
  ExpandRowWrapper,
  ExpandIconWrapper,
  OptionWrapper,
  IconWrapper,
  LinkHoverWrapper,
};
