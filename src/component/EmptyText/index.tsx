import styled from "styled-components";
import { EMPTY_STRING } from "@/config/constant";
import { ITheme } from "@/style/theme";

const Wrapper = styled.span`
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
`;

const EmptyText = ({ text = EMPTY_STRING }: { text?: string }) => (
  <Wrapper>{text}</Wrapper>
);

export default EmptyText;
