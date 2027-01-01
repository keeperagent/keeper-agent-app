import { ButtonHTMLAttributes, ReactNode } from "react";
import { Tooltip, TooltipProps } from "antd";
import { IconButtonWrapper } from "./style";

type IProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  title: string;
  icon: ReactNode;
  tooltipStyles?: TooltipProps["styles"];
  isTooltipHidden?: boolean;
};

const IconButton = (props: IProps) => {
  const {
    title,
    icon,
    tooltipStyles,
    isTooltipHidden,
    className = "",
    ...buttonProps
  } = props;

  return (
    <Tooltip title={isTooltipHidden ? "" : title} styles={tooltipStyles}>
      <IconButtonWrapper
        type="button"
        aria-label={title}
        className={`icon-motion ${className}`}
        {...buttonProps}
      >
        {icon}
      </IconButtonWrapper>
    </Tooltip>
  );
};

export default IconButton;
