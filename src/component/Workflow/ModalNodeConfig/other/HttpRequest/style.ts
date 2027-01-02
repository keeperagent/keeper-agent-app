import styled from "styled-components";
import { ITheme } from "@/style/theme";
import { FormLabelWrapper } from "@/component/Workflow/ModalNodeConfig/common/sharedStyle";
import { WalletWrapper } from "@/component/Workflow/ModalNodeConfig/onchain/OnchainForm/style";

const RequestWrapper = styled(WalletWrapper)`
  grid-template-columns: 13rem minmax(0, 1fr);
  align-items: start;
`;

const CodeLabel = styled(FormLabelWrapper)`
  margin-bottom: 0.8rem;
  font-size: 1.1rem;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
`;

const HintText = styled.div`
  margin-bottom: 1rem;
  font-size: 1.1rem;
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
`;

const HelpIcon = styled.span`
  display: inline-flex;
  margin-left: 0.7rem;

  svg {
    width: 1.5rem;
    height: 1.5rem;
  }
`;

export { RequestWrapper, CodeLabel, HintText, HelpIcon };
