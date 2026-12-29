import styled from "styled-components";
import { PickerButton } from "../AgentPicker/style";

type IButtonProps = {
  $background: string;
  $height: number;
  $borderRadius: number;
};

const BalancePickerButton = styled(PickerButton)<IButtonProps>`
  flex-shrink: 0;
  height: ${({ $height }) => $height}px;
  margin-left: auto;
  padding: 0 1.2rem;
  border-radius: ${({ $borderRadius }) => $borderRadius}px;
  background: ${({ $background }) => $background};
  font-size: 1.4rem;
  font-weight: 600;

  .total {
    font-variant-numeric: tabular-nums;
  }
`;

export { BalancePickerButton };
