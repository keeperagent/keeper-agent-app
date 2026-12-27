import styled from "styled-components";
import { ITheme } from "@/style/theme";

const CampaignList = styled.div`
  width: 28rem;
  font-size: 1.2rem;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};

  .row {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    height: 2.4rem;
  }

  .dot {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .dot.other {
    background-color: ${({ theme }: { theme: ITheme }) => theme.colorBorder};
  }

  .name {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .percent {
    width: 3.6rem;
    text-align: right;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }
`;

export { CampaignList };
