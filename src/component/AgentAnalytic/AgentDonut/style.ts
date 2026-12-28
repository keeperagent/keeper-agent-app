import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  min-height: 38rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1.6rem;

  .donut {
    position: relative;
    height: 21rem;
  }

  .center {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  .total {
    display: flex;
    font-size: 3.2rem;
    font-weight: 700;
    line-height: 1.2;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .caption {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .list-agent {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }

  .agent {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .dot {
    flex-shrink: 0;
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
  }

  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .failed {
    font-size: 1.1rem;
    color: var(--color-error);
  }

  .count {
    min-width: 7rem;
    text-align: right;
  }

  .unit {
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }
`;

export { Wrapper };
