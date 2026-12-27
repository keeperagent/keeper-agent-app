import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, 25rem 7rem);
  row-gap: 2rem;
  align-items: center;
`;

const CardSlot = styled.div``;

const Connector = styled.div`
  width: 100%;
  height: 2px;
  position: relative;
  background-color: ${({ theme }: { theme: ITheme }) =>
    theme?.colorTextSecondary};

  &::after {
    position: absolute;
    right: -0.1rem;
    top: 50%;
    transform: translate(0, -50%);
    content: "";
    width: 0;
    height: 0;
    border-top: 0.6rem solid transparent;
    border-bottom: 0.6rem solid transparent;
    border-left: 0.9rem solid
      ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  &::before {
    position: absolute;
    left: -0.1rem;
    top: 50%;
    transform: translate(0, -50%);
    content: "";
    width: 0.9rem;
    height: 0.9rem;
    border-radius: 50%;
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorTextSecondary};
  }
`;

const NextStepBadge = styled.div`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.6rem;

  .line {
    position: relative;
    height: 2px;
    width: 4rem;
    flex-shrink: 0;
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorTextSecondary};

    &::after {
      position: absolute;
      right: -0.1rem;
      top: 50%;
      transform: translate(0, -50%);
      content: "";
      width: 0;
      height: 0;
      border-top: 0.6rem solid transparent;
      border-bottom: 0.6rem solid transparent;
      border-left: 0.9rem solid
        ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }

    &::before {
      position: absolute;
      left: -0.1rem;
      top: 50%;
      transform: translate(0, -50%);
      content: "";
      width: 0.9rem;
      height: 0.9rem;
      border-radius: 50%;
      background-color: ${({ theme }: { theme: ITheme }) =>
        theme?.colorTextSecondary};
    }
  }

  .number {
    background-color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 25%,
      transparent
    );
    width: 1.8rem;
    height: 1.8rem;
    min-width: 1.8rem;
    border-radius: 3px;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: 1rem;
    font-weight: 500;
    flex-shrink: 0;
  }
`;

const StepCard = styled.div`
  background: ${({ theme }: { theme: ITheme }) => theme?.colorBgSurface};
  border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  border-radius: 0.5rem;
  padding: 1.2rem 1.6rem;
  width: 25rem;
  height: 12rem;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  overflow: hidden;
  transition: border-color 0.15s ease;

  &.disabled {
    opacity: 0.5;
  }

  &.current-step {
    border-color: var(--color-primary);
  }

  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.8rem;
    margin-bottom: 0.6rem;

    .right-group {
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }
  }

  .order {
    background-color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary} 25%,
      transparent
    );
    width: 1.8rem;
    height: 1.8rem;
    min-width: 1.8rem;
    border-radius: 3px;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: 1rem;
    font-weight: 500;
  }

  .last-run {
    margin-top: auto;
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .label {
    font-size: 1rem;
    margin-top: 0.4rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};

    &:first-of-type {
      margin-top: 0;
    }
  }

  .name {
    font-size: 1.2rem;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;

    &.clickable {
      cursor: pointer;

      &:hover {
        color: var(--color-text-hover);
      }
    }

    &.prompt {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      flex-shrink: 0;
      white-space: normal;
      overflow-wrap: anywhere;
      font-weight: 400;
    }
  }
`;

const ProviderBadge = styled.div`
  display: inline-flex;
  align-items: center;
  min-width: 0;
  padding: 0.1rem 0.7rem;
  border-radius: 2rem;
  border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};

  img {
    width: 1.2rem;
    height: 1.2rem;
    border-radius: 50%;
    object-fit: cover;
    margin-right: 0.6rem;
    flex-shrink: 0;
  }

  span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 1.1rem;
    font-weight: 500;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }
`;

export { Wrapper, CardSlot, Connector, NextStepBadge, StepCard, ProviderBadge };
