import styled, { css } from "styled-components";
import { ITheme } from "@/style/theme";

const runColor = css`
  .run {
    width: 0.9rem;
    height: 0.9rem;
    border-radius: 0.2rem;
    background-color: var(--ant-color-text-placeholder);
  }

  .run.success {
    background-color: var(--color-success);
  }

  .run.error {
    background-color: var(--color-error);
  }

  .run.running {
    background-color: var(--color-blue);
  }
`;

const RecentRunsWrapper = styled.div`
  display: flex;
  align-items: center;
  height: 2.1rem;
  gap: 0.3rem;

  &.empty {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  ${runColor}

  .run {
    padding: 0;
    border: none;
    cursor: pointer;

    &:hover {
      opacity: 0.7;
    }
  }
`;

const RunTooltipWrapper = styled.div`
  font-size: 1.2rem;
  line-height: 1.7;
  white-space: nowrap;

  ${runColor}

  .status {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-weight: 600;
  }
`;

export { RecentRunsWrapper, RunTooltipWrapper };
