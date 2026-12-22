import styled from "styled-components";
import { ITheme } from "@/style/theme";

const MasterPasswordPageWrapper = styled.div`
  min-height: 100vh;
  padding: 4rem;
  width: 100%;
  overflow: hidden;
  font-size: 1.6rem;
  display: flex;
  justify-content: center;
  align-items: center;
  background: radial-gradient(ellipse at bottom, #1b2735 0%, #090a0f 100%);
  position: relative;
  overflow: hidden;

  .main {
    display: flex;
    justify-content: center;
    align-items: center;
    position: relative;

    .form-column {
      display: flex;
      flex-direction: column;
      align-items: center;
      z-index: 1;
    }

    .form-mascot {
      margin-bottom: 1rem;
    }

    .background-1 {
      position: absolute;
      width: 0.001px;
      height: 10rem;
      transform: rotateZ(25deg);
      background-color: transparent;
      box-shadow: 0px 0px 20rem 10rem rgba(79, 70, 229, 0.4);
      z-index: 0;
      left: -2rem;
    }

    .background-2 {
      position: absolute;
      width: 0.001px;
      height: 15rem;
      transform: rotateZ(10deg);
      background-color: transparent;
      box-shadow: 0px 0px 20rem 10rem rgba(237, 83, 224, 0.2);
      z-index: 0;
      right: -2rem;
      top: 2rem;
    }
  }

  .background-3 {
    position: absolute;
    width: 100%;
    height: 100%;
    top: 2rem;
    left: 2rem;
  }
`;

const MasterPasswordFormWrapper = styled.div`
  padding: var(--padding);
  padding-left: 3rem;
  padding-right: 3rem;
  padding-bottom: 3rem;
  box-shadow: var(--box-shadow);
  width: 43rem;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: radial-gradient(
    ellipse at top right,
    rgba(79, 70, 229, 0.15) 0%,
    rgba(48, 48, 48, 0.3) 100%
  );
  border-radius: var(--border-radius);

  .heading {
    margin-bottom: 1rem;
    margin-top: 1rem;
    display: flex;
    justify-content: center;
    align-items: center;
    font-weight: 600;
    font-size: 1.9rem;
    color: white;
  }

  .sub-heading {
    margin-bottom: 2rem;
    text-align: center;
    font-size: 1.3rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    line-height: 1.6;
  }

  .ant-input {
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};

    &::placeholder {
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
    }
  }

  .form {
    width: 100%;
  }

  .footer {
    margin-top: var(--margin-top);
    margin-bottom: 1rem;
    display: flex;
    justify-content: flex-end;
    width: 100%;

    .footer-link {
      cursor: pointer;
      transition: all 0.2s ease-in-out;
      color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
      font-size: 1.2rem;
      font-weight: 500;

      &:hover {
        color: ${({ theme }: { theme: ITheme }) => theme.colorPrimaryLight};
      }
    }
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

  .ant-form-item-label {
    label {
      color: white !important;
    }
  }

  .password {
    .ant-form-item {
      margin-bottom: 0;
    }
  }

  label {
    font-weight: 500;
  }
`;

export { MasterPasswordPageWrapper, MasterPasswordFormWrapper };
