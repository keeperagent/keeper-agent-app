import styled from "styled-components";
import { ITheme } from "@/style/theme";

const ColumnWrapper = styled.div`
  border-radius: 1rem;
  border: 1px solid ${({ theme }: { theme: ITheme }) => theme?.colorBorder};
  padding: 4rem 1.5rem 1.5rem 1.5rem;
  position: relative;
  width: 23rem;
  margin-right: 0.5rem;
  margin-left: 0.5rem;

  &:first-child {
    margin-left: 0;
  }

  &:last-child {
    margin-right: 0;
  }

  &:hover {
    border-color: color-mix(
      in srgb,
      ${({ theme }: { theme: ITheme }) => theme?.colorBorder},
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderHover}
    );
  }

  &.active {
    border: 1px dashed var(--color-primary);
  }

  .col-label {
    position: absolute;
    left: 1.5rem;
    top: 1rem;

    & * {
      color: white;
    }
  }

  .is-valid {
    position: absolute;
    right: 1.5rem;
    top: 1rem;
    display: flex;
    justify-content: center;
    align-items: center;

    svg {
      height: 2rem;
      width: 2rem;
      min-width: 2rem;
      min-height: 2rem;
    }
  }

  .content {
    .label {
      font-size: 1.1rem;
      margin-bottom: 0.6rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
      font-weight: 500;
    }

    .ant-checkbox-wrapper {
      font-size: 1.1rem !important;
    }
  }
`;

export { ColumnWrapper };
