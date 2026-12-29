import styled from "styled-components";
import { ITheme } from "@/style/theme";

const Wrapper = styled.label<{ $hasFieldBelow?: boolean }>`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  margin-bottom: ${({ $hasFieldBelow }) =>
    $hasFieldBelow ? "0.8rem" : "1.5rem"};
  cursor: pointer;

  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .title {
    font-size: 1.3rem;
    color: var(--ant-color-text-heading);
  }

  .description {
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }
`;

export { Wrapper };
