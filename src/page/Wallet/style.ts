import styled from "styled-components";
import { FillHeightPage } from "@/style/layout";

const WalletPageWrapper = styled(FillHeightPage)`
  font-size: 1.6rem;

  .tab-content {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
`;

export { WalletPageWrapper };
