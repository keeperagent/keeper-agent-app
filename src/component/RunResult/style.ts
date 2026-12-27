import styled from "styled-components";
import { ITheme } from "@/style/theme";

const RunResultWrapper = styled.span`
  white-space: nowrap;

  &.empty,
  .time {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .ant-badge {
    margin-right: 0.4rem;
  }

  .ant-badge-status-dot {
    width: 0.8rem !important;
    height: 0.8rem !important;
  }
`;

export { RunResultWrapper };
