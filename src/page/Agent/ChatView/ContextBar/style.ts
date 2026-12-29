import styled from "styled-components";
import { ITheme } from "@/style/theme";

const ContextBarWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 0.4rem;
  flex-wrap: wrap;

  .context-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.3rem 0.8rem;
    border-radius: 1.2rem;
    font-size: 1.1rem;
    cursor: pointer;
    white-space: nowrap;
    background: transparent;
    border: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderOutlineBtn};
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    transition: all 0.15s ease;

    &:hover {
      background: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
    }

    &.placeholder {
      opacity: 0.5;
      font-style: italic;
    }

    .chip-icon {
      width: 1.3rem;
      height: 1.3rem;
      border-radius: 50%;
      object-fit: contain;
      margin-right: 0.3rem;
    }

    .chip-label {
      max-width: 12rem;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .chip-wallet {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }
  }

  .context-actions {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .preset-button {
    height: 2.4rem;
    border-radius: 1.2rem;
  }

  .setting-button {
    width: 2.6rem;
    height: 2.6rem;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 0.8rem;
    background: transparent;
    cursor: pointer;
    transition: background 0.15s ease;

    svg {
      fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }

    &:hover {
      background: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary-light);
      outline-offset: 2px;
    }
  }
`;

const OptionListWrapper = styled.div<{ $width: string }>`
  width: ${({ $width }) => $width};
  max-height: 28rem;
  overflow-x: hidden;
  overflow-y: auto;
  margin-right: -0.8rem;
  padding-right: 0.8rem;

  .ant-empty-image {
    height: 5rem;
  }

  .ant-empty-description {
    font-size: 1.1rem;
  }

  .preset-empty {
    svg {
      width: 5rem;
    }
  }
`;

const WalletFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 0.8rem;
  padding: 0.8rem 0.8rem 0;
  border-top: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};

  .wallet-label {
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

const DrawerSavePreset = styled.div`
  margin-bottom: 1.5rem;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};

  .preset-save-label {
    font-size: 1.3rem;
    margin-bottom: 1rem;
  }

  .preset-summary {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 0.6rem;

    & > span {
      display: inline-block;
      padding: 0.5rem 1rem;
      border-radius: var(--border-radius);
      font-size: 1rem;
      background: ${({ theme }: { theme: ITheme }) =>
        theme?.colorBgTransparentLight};
      border: 1px solid
        ${({ theme }: { theme: ITheme }) => theme?.colorBgTransparent};
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }
  }

  .preset-save-row {
    display: flex;
    gap: 1.5rem;
    align-items: center;
    margin-top: 1rem;
  }
`;

const DrawerPresetSection = styled.div`
  .ant-empty-description {
    font-size: 1.3rem;
  }

  .preset-empty {
    padding: 1.5rem 0;

    svg {
      width: 9rem;
    }
  }

  .list-preset {
    max-height: 43rem;
    overflow-y: auto;
  }
`;

export {
  ContextBarWrapper,
  OptionListWrapper,
  WalletFooter,
  DrawerSavePreset,
  DrawerPresetSection,
};
