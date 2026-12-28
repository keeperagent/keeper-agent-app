import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  width: 100%;
  max-width: 64rem;
  box-sizing: border-box;
  padding: 3rem 0 4rem;
  display: flex;
  flex-direction: column;
  align-items: center;

  &.all-set {
    justify-content: center;
  }

  .page-title {
    margin: 0.4rem 0 0;
    font-size: 2.4rem;
    font-weight: 700;
    line-height: 1.3;
    text-align: center;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .subtitle {
    margin: 0.6rem 0 0;
    font-size: 1.4rem;
    text-align: center;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .open-dashboard {
    margin-top: 2.4rem;
  }

  .progress {
    margin: 2.4rem 0 1.6rem;
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  .segment {
    flex: 1;
    height: 0.5rem;
    border-radius: 0.5rem;
    background-color: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
    transition: background-color 0.25s ease;

    &.done {
      background-color: var(--color-success);
    }
  }

  .progress-text {
    margin-left: 0.8rem;
    font-size: 1.2rem;
    white-space: nowrap;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .list-step {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .note {
    margin-top: 0.6rem;
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .optional-label {
    width: 100%;
    margin: 2.8rem 0 1rem;
    font-size: 1.2rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .list-optional {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
  }

  .skip {
    margin-top: 2.4rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }
`;

export { Wrapper };
