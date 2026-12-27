import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { cardStyle } from "@/style/card";

const ItemWrapper = styled.div`
  width: 100%;
  display: flex;
  ${cardStyle}
  padding: 2rem 1.5rem;
  height: 14rem;

  .logo {
    height: 4rem;
    width: 4rem;
    margin-right: 1.5rem;

    img {
      height: 4rem;
      width: 4rem;
    }
  }

  .info {
    width: 100%;
    display: flex;
    flex-direction: column;

    .name {
      font-size: 1.4rem;
      font-weight: 600;
      margin-bottom: 0.7rem;
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
    }

    .description {
      font-size: 1.2rem;
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
      line-height: 1.7rem;
    }

    .footer {
      margin-top: auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      align-items: flex-end;

      .btn-delete,
      .btn-open__folder {
        display: flex;
        justify-content: center;
        align-items: center;
        width: 2.6rem;
        height: 2.6rem;
        border-radius: 0.6rem;
        cursor: pointer;

        &:hover {
          background-color: ${({ theme }: { theme: ITheme }) =>
            theme.colorBorderSubtle};
        }

        svg {
          width: 1.4rem;
          height: 1.4rem;
          min-width: 1.4rem;
          min-height: 1.4rem;
          transform: scale(1.1);
        }
      }

      .btn-delete:hover svg {
        fill: var(--color-error);
      }

      .btn-open__folder:hover svg {
        fill: var(--color-primary);
      }

      .tool {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        /* keeps the icons where they were, the hover area goes around them */
        margin: 0 -0.6rem -0.6rem 0;
      }

      .id {
        margin-bottom: 0.5rem;
      }

      .version,
      .id {
        font-size: 1.1rem;
        text-align: end;
        font-weight: 600;
        text-align: left;

        span {
          font-weight: 600;
          font-size: 1rem;
          margin-right: 0.5rem;
          color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
        }

        .label {
          width: 50px;
          font-weight: 400;
          color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
        }
      }

      .btn-id {
        font-size: 1rem;
        color: var(--color-white);
        background-color: var(--color-primary);
        padding: 0.5rem;
        margin-right: 1rem;
        border: none;
        border-radius: 5px;

        &:hover {
          cursor: pointer;
        }
      }
    }
  }
`;

export { ItemWrapper };
