import { ITheme } from "@/style/theme";
import styled from "styled-components";

const Wrapper = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  font-size: 1.6rem;

  .schedule-cell {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;

    .repeat-label {
      font-size: 1.1rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }
  }

  .no-run {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .heading {
    width: 100%;
    margin-top: 1rem;
    margin-bottom: var(--margin-bottom-large);
    display: flex;
    align-items: center;
    justify-content: flex-start;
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

const ScheduleNameWrapper = styled.div`
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  overflow: hidden;
  width: 100%;

  &:hover {
    .name-text {
      color: var(--color-text-hover);
      font-weight: 500;
    }
  }

  .name {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    overflow: hidden;

    .name-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
      flex: 1;
    }
  }

  .note {
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    width: 100%;
  }

  .ant-badge-status-dot {
    width: 0.8rem !important;
    height: 0.8rem !important;
  }
`;

const ExpandRowWrapper = styled.div`
  display: flex;
  flex-direction: column;

  .date {
    display: flex;
    flex-wrap: wrap;
    margin-bottom: var(--margin-bottom);
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};

    .item {
      display: flex;
      gap: 0.6rem;
    }

    .item:not(:last-child)::after {
      content: "·";
      margin-right: 0.6rem;
    }
  }
`;

export {
  Wrapper,
  ExpandIconWrapper,
  IconWrapper,
  ScheduleNameWrapper,
  ExpandRowWrapper,
};
