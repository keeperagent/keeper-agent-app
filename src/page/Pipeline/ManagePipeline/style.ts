import styled from "styled-components";
import { ITheme } from "@/style/theme";

const IconWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 1rem;

  .icon {
    cursor: pointer;
    display: flex;
    align-items: center;
  }

  svg {
    width: 1.7rem;
    height: 1.7rem;
    min-width: 1.7rem;
    min-height: 1.7rem;
    padding: 0.2rem;
    fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};

    &:hover {
      fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }
  }
`;

const ExpandRowWrapper = styled.div`
  padding: 1rem 2rem;

  .step-label {
    font-size: 1.2rem;
    margin-bottom: 0.5rem;
  }

  .linked-campaign {
    margin-bottom: var(--margin-bottom);

    .label {
      font-weight: 600;
      font-size: 1.2rem;
      margin-bottom: 0.5rem;
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    }

    .campaign-item {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      margin-bottom: 0.5rem;

      .icon {
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 0.4rem 0.5rem;
        background-color: var(--color-bg-primary);
        border-radius: var(--border-radius);
        cursor: pointer;

        svg {
          width: 1.7rem;
          height: 1.7rem;
          min-width: 1.7rem;
          min-height: 1.7rem;
          padding: 0.2rem;
          fill: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
        }
      }

      .detail {
        cursor: pointer;

        &:hover .name {
          color: var(--color-text-hover);
        }
      }

      .name {
        font-size: 1.3rem;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
      }

      .description {
        font-size: 1.1rem;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      }
    }
  }

  .date {
    display: flex;
    margin-bottom: var(--margin-bottom);

    .item {
      margin-right: 3rem;

      .label {
        font-weight: 600;
        font-size: 1.2rem;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
      }

      .value {
        font-size: 1.2rem;
        color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
      }
    }
  }
`;

const SegmentedIconWrapper = styled.span`
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;

  svg {
    width: 1.5rem;
    height: 1.5rem;
    min-width: 1.5rem;
    min-height: 1.5rem;
  }
`;

export { IconWrapper, ExpandRowWrapper, SegmentedIconWrapper };
