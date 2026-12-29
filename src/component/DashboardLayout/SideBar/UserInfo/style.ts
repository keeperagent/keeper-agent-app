import styled from "styled-components";
import { ITheme } from "@/style/theme";

const UserInfoWrapper = styled.div`
  flex: 1;
  min-width: 0;

  .user {
    display: flex;
    align-items: center;
    gap: 1.2rem;
    padding: 0.6rem 0.4rem 0.6rem 1rem;
    border-radius: 1rem;
    cursor: pointer;
    transition: background 0.15s ease;

    &:hover,
    &.ant-dropdown-open {
      background: ${({ theme }: { theme: ITheme }) => theme.colorBorderSubtle};
    }

    &:not(:has(.user-detail)) {
      padding: 0.6rem;
    }
  }

  .user-avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 50%;
    background: rgba(245, 158, 11, 0.18);
    /* a bit of the text color: lighter in the dark theme, darker in the light one */
    color: color-mix(
      in srgb,
      #f59e0b 55%,
      ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary}
    );
    font-size: 1.2rem;
    font-weight: 600;
    flex-shrink: 0;
  }

  .user-detail {
    min-width: 0;
  }

  .user-name,
  .user-note {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .user-name {
    font-size: 1.2rem;
    font-weight: 500;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .user-note {
    margin-top: 0.2rem;
    font-size: 1rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }
`;

export { UserInfoWrapper };
