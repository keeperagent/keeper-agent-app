import styled, { css } from "styled-components";
import { ITheme } from "@/style/theme";

const LayoutWrapper = styled.div`
  .scroll {
    max-height: calc(100vh - 31.4rem);
    margin-right: -1rem;
    padding-right: 1rem;
    overflow-y: auto;
  }

  .scroll > :last-child {
    margin-bottom: 0.2rem;
  }

  .footer {
    margin-top: 2.4rem;

    & > div {
      padding: 0;
    }
  }

  .ant-input-suffix .button {
    justify-content: center;
    width: 2.2rem;
    height: 2.2rem;
    margin-right: -0.45rem;
    padding: 0;
    background-color: transparent;
    cursor: pointer;
    transition: background-color 0.2s ease;

    svg {
      fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      transition: fill 0.2s ease;
    }
  }

  .ant-input-suffix .button:hover,
  .ant-input-suffix .ant-popover-open .button {
    background-color: ${({ theme }: { theme: ITheme }) => theme?.colorBorder};

    svg {
      fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }
  }

  .ant-form-item-label label {
    width: 100%;

    &::after {
      display: none;
    }
  }
`;

const labelStyle = css`
  .ant-form-item-label label {
    height: auto;
    font-size: 1.2rem !important;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

const boxStyle = css`
  padding: 1.2rem 1.4rem;
  border: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  border-radius: 1rem;
  background: ${({ theme }: { theme: ITheme }) => theme?.colorBgNested};
  transition: border-color 0.2s ease;

  &:hover,
  &:focus-within {
    border-color: ${({ theme }: { theme: ITheme }) => theme?.colorBorderInput};
  }

  .custom-input,
  .custom-select {
    padding-inline: 0;
    background: transparent !important;
    border-color: transparent !important;
  }
`;

// small choices in the title of a box, like "Approve" and "Revoke"
const ActionWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 0.4rem;

  .ant-segmented {
    margin-left: -0.8rem;
    padding: 0;
    background: transparent;
  }

  .ant-segmented-item {
    border-radius: 0.6rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .ant-segmented-item-selected,
  .ant-segmented-thumb {
    border-radius: 0.6rem;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
    box-shadow: none;
  }

  .ant-segmented-item-selected {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  .ant-segmented-item-label {
    min-height: 2.4rem;
    padding: 0 0.8rem;
    font-size: 1.2rem !important;
    line-height: 2.4rem;
  }
`;

const TokenPairWrapper = styled.div`
  ${labelStyle}

  margin-bottom: 1.5rem;

  .token-box {
    ${boxStyle}
  }

  .token-box.receive {
    padding-bottom: 0.6rem;
  }

  .token-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.2rem;
    font-size: 1.2rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .title-help {
    margin-left: 0.4rem;
    cursor: help;
  }

  .title-switch {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    cursor: pointer;
  }

  .token-box .ant-form-item {
    margin-bottom: 0 !important;
  }

  .token-box .ant-form-item-label {
    padding: 0.5rem 0 0.1rem;
  }

  .token-box .amount {
    .custom-input input {
      font-size: 2.2rem !important;
      font-weight: 600 !important;
      line-height: 3rem !important;
    }

    &.variable .custom-input input {
      font-size: 1.6rem !important;
      font-weight: 500 !important;
    }
  }

  .amount-text {
    font-size: 2.2rem;
    font-weight: 600;
    line-height: 4.6rem;
  }

  .switch-row {
    position: relative;
    z-index: 1;
    display: flex;
    justify-content: center;
    height: 0.8rem;
  }

  .switch-button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.4rem;
    height: 3.4rem;
    margin-top: -1.3rem;
    padding: 0;
    border: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderInput};
    border-radius: 1rem;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBgCard};
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    cursor: pointer;
    outline: none;
    transition:
      background 0.2s ease,
      border-color 0.2s ease;

    .switch-icon {
      display: flex;
      transition: rotate 0.3s ease;
    }

    svg {
      width: 1.5rem;
      height: 1.5rem;
    }

    &:hover,
    &:focus-visible {
      border-color: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 50%,
        ${({ theme }: { theme: ITheme }) => theme?.colorBgCard}
      );
      background: color-mix(
        in srgb,
        ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary} 8%,
        ${({ theme }: { theme: ITheme }) => theme?.colorBgCard}
      );
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .switch-button .switch-icon {
      transition: none;
    }
  }
`;

const GroupTitle = styled.div`
  margin-bottom: 0.8rem;
  font-size: 1.2rem;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
`;

const ParameterListWrapper = styled.div`
  margin-bottom: 1.5rem;
  padding: 0.8rem 1.4rem;
  border: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  border-radius: 1rem;
  background: ${({ theme }: { theme: ITheme }) => theme?.colorBgNested};

  .row {
    --row-height: 3.8rem;
    display: grid;
    align-items: start;
    grid-template-columns: minmax(0, 45fr) auto minmax(0, 55fr);
    gap: 1.2rem;
    padding: 0.4rem 0;
  }

  .row.result {
    --row-height: 2.8rem;
  }

  .ant-form-item {
    margin-bottom: 0 !important;
  }

  .ant-form-item-control-input {
    min-height: var(--row-height) !important;
  }

  .value {
    display: flex;
    height: var(--row-height);
    gap: 0.8rem;
    min-width: 0;
    line-height: var(--row-height);
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .name,
  .type {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    font-size: 1.2rem;
  }

  .type {
    flex-shrink: 3;
    font-size: 1rem;
    opacity: 0.7;
  }

  .arrow {
    font-size: 1.2rem;
    line-height: var(--row-height);
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    transition: opacity 0.2s ease;
  }

  .row:has(input:placeholder-shown) .arrow {
    opacity: 0.3;
  }

  .custom-input {
    height: var(--row-height);
    padding-block: 0;
  }

  .result .custom-input {
    font-size: 1.2rem !important;
  }
`;

const WalletWrapper = styled.div`
  ${labelStyle}

  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
  margin-bottom: 1.5rem;

  .ant-form-item {
    margin-bottom: 0 !important;
    ${boxStyle}
    padding-bottom: 0.6rem;
  }

  .full-width {
    grid-column: 1 / -1;
  }

  .ant-form-item-label {
    padding: 0;
  }
`;

const RowPanel = styled.div`
  ${labelStyle}

  margin-bottom: 0.2rem;
  border: 1px solid
    ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  border-radius: 1rem;
  overflow: hidden;

  & > section {
    margin-bottom: 0;
    border: none;
    border-radius: 0;
    background: none;
  }

  & > section + section {
    border-top: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};
  }

  & > section > .header {
    padding: 1.1rem 1.4rem;
  }

  & > section > .header > .heading > .title {
    font-size: 1.3rem;
    font-weight: 500;
  }

  & > section > .header > .summary {
    max-width: 65%;
    font-size: 1.2rem;
  }

  & > section > .content > .clip > .body {
    padding: 0.4rem 1.4rem 0.1rem;
    border-top: none;
  }
`;

const EndpointWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 0.8rem;

  min-width: 0;

  img {
    flex-shrink: 0;
    width: 1.5rem;
    height: 1.5rem;
  }

  .name {
    overflow: hidden;
    font-size: 1.3rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .description {
    font-size: 1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

const ChainLabel = styled.span`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;

  button {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font-size: 1.1rem;
    cursor: pointer;
    transition: color 0.2s ease;

    &:hover,
    &:focus-visible {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }

    svg {
      width: 0.9rem;
      height: 0.9rem;
    }
  }
`;

const ContractWrapper = styled.div`
  font-size: 1.3rem;

  .address {
    margin-top: 0.3rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

export {
  ActionWrapper,
  ChainLabel,
  ContractWrapper,
  GroupTitle,
  ParameterListWrapper,
  LayoutWrapper,
  TokenPairWrapper,
  WalletWrapper,
  RowPanel,
  EndpointWrapper,
};
