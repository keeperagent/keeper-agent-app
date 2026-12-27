import styled from "styled-components";
import { ITheme } from "@/style/theme";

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

export { StatusLabelWrapper };
