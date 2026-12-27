import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { chainColors } from "@/component/StatCards/style";

const ChainList = styled.div`
  width: 18rem;
  font-size: 1.2rem;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};

  .row {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    height: 2.4rem;
  }

  .logo,
  .dot {
    width: 1.4rem;
    height: 1.4rem;
    object-fit: contain;
  }

  .dot {
    border: 0.4rem solid transparent;
    border-radius: 50%;
    background-clip: padding-box;
  }

  .name {
    flex: 1;
  }

  .percent {
    width: 3.6rem;
    text-align: right;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  ${chainColors}
`;

export { ChainList };
