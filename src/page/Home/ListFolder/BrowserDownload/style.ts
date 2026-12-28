import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0 0.5rem;

  .status-row,
  .ant-progress {
    margin-bottom: 0.5rem;
  }

  .status-row {
    display: flex;
    align-items: center;
  }

  .status-info {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1.2rem;
    font-weight: 500;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    margin-right: var(--margin-right);
  }
`;

export { Wrapper };
