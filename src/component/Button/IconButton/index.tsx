import { ButtonHTMLAttributes, ReactNode } from "react";
import { Tooltip, TooltipProps } from "antd";
import { IconButtonWrapper } from "./style";

type IProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  title: string;
  icon: ReactNode;
  tooltipStyles?: TooltipProps["styles"];
};

const IconButton = (props: IProps) => {
  const { title, icon, tooltipStyles, ...buttonProps } = props;

  return (
    <Tooltip title={title} styles={tooltipStyles}>
      <IconButtonWrapper type="button" aria-label={title} {...buttonProps}>
        {icon}
      </IconButtonWrapper>
    </Tooltip>
  );
};

export default IconButton;
