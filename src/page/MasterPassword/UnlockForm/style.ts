import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const UnlockFormWrapper = styled.div`
  position: relative;
  display: flex;
  z-index: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 27rem;

  form {
    width: 100%;
  }

  .password-field {
    --c-text: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
    --c-text-light: ${({ theme }: { theme: ITheme }) =>
      theme.colorTextSecondary};

    input,
    .ant-input {
      color: ${({ theme }: { theme: ITheme }) =>
        theme.colorTextPrimary} !important;
    }
  }

  &.has-error .ant-input-affix-wrapper {
    box-shadow: 0 0 0 1px var(--color-error) !important;
  }
`;

export const HintText = styled.p`
  font-size: 1.1rem;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  text-align: center;
  margin-top: 0.5rem;

  &.error {
    color: var(--color-error);
  }
`;

export const UnlockButtonWrapper = styled.div``;

export const LinkRow = styled.div`
  margin-top: var(--margin-top);
  display: flex;
  justify-content: space-between;
  width: 100%;
`;

export const ResetLink = styled.div`
  cursor: pointer;
  transition: all 0.2s ease-in-out;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  font-size: 1.2rem;
  font-weight: 500;

  &:hover {
    color: ${({ theme }: { theme: ITheme }) => theme.colorPrimaryLight};
  }
`;
