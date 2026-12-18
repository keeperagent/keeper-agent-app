import styled from "styled-components";
import { ITheme } from "@/style/theme";

const HistoryPageWrapper = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  font-size: 1.6rem;

  .toolbar {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: var(--margin-bottom-large);
  }

  .setting {
    cursor: pointer;
    margin-left: auto;

    svg {
      width: 2rem;
      height: 2rem;
      padding: 0.2rem;
      fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }
  }

  .sub-text {
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .row-actions {
    display: flex;
    gap: 0.8rem;
    align-items: center;
  }
`;

const ExecutionDetailWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  font-size: 1.3rem;

  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem 1.6rem;
  }

  .step {
    border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
    border-radius: 0.8rem;
    padding: 1rem 1.2rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .step-header {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    flex-wrap: wrap;
  }

  .step-title {
    font-weight: 600;
  }

  .block-title {
    font-weight: 600;
    margin-top: 0.4rem;
  }

  pre {
    margin: 0;
    padding: 0.8rem 1rem;
    max-height: 24rem;
    overflow: auto;
    white-space: pre-wrap;
    word-break: break-word;
    border-radius: 0.6rem;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBgSecondary};
  }

  pre.error {
    color: var(--color-error, #ff4d4f);
  }
`;

export { HistoryPageWrapper, ExecutionDetailWrapper };
