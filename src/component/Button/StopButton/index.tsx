import { Tooltip } from "antd";
import { StopButtonWrapper } from "./style";

type StopButtonProps = {
  label: string;
  onClick: () => void;
};

const StopButton = ({ label, onClick }: StopButtonProps) => {
  return (
    <Tooltip title={label}>
      <StopButtonWrapper type="button" onClick={onClick} aria-label={label}>
        <span className="stop-square" />
      </StopButtonWrapper>
    </Tooltip>
  );
};

export default StopButton;
