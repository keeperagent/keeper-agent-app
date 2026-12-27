import styled from "styled-components";
import { ITheme } from "@/style/theme";

const RunResultWrapper = styled.span`
  display: inline-flex;
  align-items: baseline;
  white-space: pre;

  &.empty,
  .time {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .ant-badge {
    display: inline-flex;
    font-size: inherit;
    margin-right: 0.6rem;
  }

  .ant-badge-status-dot {
    width: 0.8rem !important;
    height: 0.8rem !important;
    top: calc((0.8rem - 1cap) / 2) !important;
  }
`;

export { RunResultWrapper };
