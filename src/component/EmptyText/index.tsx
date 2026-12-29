import styled from "styled-components";
import { EMPTY_STRING } from "@/config/constant";
import { ITheme } from "@/style/theme";

const Wrapper = styled.span`
  color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
`;

// The gray "--" of an empty table cell
const EmptyText = () => <Wrapper>{EMPTY_STRING}</Wrapper>;

export default EmptyText;
