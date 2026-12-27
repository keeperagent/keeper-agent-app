import { ButtonHTMLAttributes, ReactNode } from "react";
import { OutlineButtonWrapper } from "./style";

type IProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  text: string;
  icon?: ReactNode;
  variant?: "default" | "danger" | "primary";
};

const OutlineButton = (props: IProps) => {
  const { text, icon, variant, className, ...buttonProps } = props;

  return (
    <OutlineButtonWrapper
      type="button"
      className={[variant, className].filter(Boolean).join(" ")}
      {...buttonProps}
    >
      {icon}
      {text}
    </OutlineButtonWrapper>
  );
};

export default OutlineButton;
