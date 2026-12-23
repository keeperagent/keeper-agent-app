import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const StartScreenWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
  justify-content: flex-start;
  padding: 2.4rem 0 2rem;

  .hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.6rem;
  }

  .icon {
    display: block;
    margin-bottom: 0.4rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorPrimary};
    filter: drop-shadow(0 0 6px rgba(133, 122, 233, 0.6));
  }

  .title {
    font-size: 1.6rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  .subtitle {
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .starters {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 0 2.4rem;
  }

  .starter {
    width: 100%;
    padding: 1rem 1.2rem;
    text-align: left;
    font-size: 1.25rem;
    line-height: 1.45;
    cursor: pointer;
    border-radius: 0.8rem;
    border: none;
    color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 80%,
      transparent
    );
    background-color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 6%,
      transparent
    );
    transition:
      color 0.15s,
      background-color 0.15s;

    &:hover {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
      background-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorPrimary} 16%,
        transparent
      );
    }
  }
`;
