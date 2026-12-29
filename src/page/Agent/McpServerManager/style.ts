import styled from "styled-components";
import { ITheme } from "@/style/theme";

export const Wrapper = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;

  .actions {
    display: flex;
    gap: 1.5rem;
    align-items: center;
    width: 100%;
    margin-bottom: 2rem;

    .btn-add {
      margin-left: auto;
    }
  }

  .list-item {
    display: flex;
    flex-wrap: wrap;
    gap: 1.6rem;

    & > * {
      flex: 0 0 calc((100% - 3.2rem) / 3);
    }
  }

  .pagination-wrap {
    margin-top: 5rem;
    display: flex;
    justify-content: center;
  }
`;

export const FormWrapper = styled.div`
  .ant-form-item.config {
    margin: -1.6rem -1.6rem -0.1rem !important;

    .ant-form-item-explain {
      padding: 0.8rem 1.6rem;
    }
  }

  label .title {
    font-size: 1.4rem;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }
`;

export const ToolCell = styled.div`
  .name {
    font-size: 1.3rem;
    font-weight: 500;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
  }

  .description {
    display: -webkit-box;
    margin-top: 0.3rem;
    overflow: hidden;
    font-size: 1.1rem;
    line-height: 1.5;
    word-break: break-word;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
`;

export const ParameterText = styled.div`
  overflow: hidden;
  font-size: 1.2rem;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const TooltipText = styled.pre`
  max-height: 35rem;
  margin: 0;
  padding: 1.1rem 1.5rem;
  overflow: auto;
  font-size: 1.2rem;
  white-space: pre-wrap;
  word-break: break-word;
  color: #d4d4d4;
`;
