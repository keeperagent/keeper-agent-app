import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.8rem 0;
`;

const Connector = styled.div`
  height: 2px;
  width: 4rem;
  flex-shrink: 0;
  margin: 0 0.6rem;
  background-color: ${({ theme }: { theme: ITheme }) =>
    theme?.colorTextSecondary};
  position: relative;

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

const StepCard = styled.div`
  border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  border-radius: 0.5rem;
  padding: 0.8rem 1.2rem;
  min-width: 15rem;

  &.disabled {
    opacity: 0.5;
  }

  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.8rem;
    margin-bottom: 0.6rem;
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

  .name {
    font-size: 1.2rem;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 18rem;
  }

  .campaign {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 18rem;
  }
`;

export { Wrapper, Connector, StepCard };
