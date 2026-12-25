import { ButtonHTMLAttributes } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { GlassButtonWrapper } from "./style";

type GlassButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  isPressed?: boolean;
};

const GlassButton = ({
  className,
  isPressed = false,
  ...buttonProps
}: GlassButtonProps) => {
  const isLightMode = useSelector((state: RootState) =>
    Boolean(state?.Layout?.isLightMode),
  );

  const classNames = [className];
  if (isPressed) {
    classNames.push("is-pressed");
  }
  if (isLightMode) {
    classNames.push("on-light");
  }

  return (
    <GlassButtonWrapper
      type="button"
      {...buttonProps}
      className={classNames.filter(Boolean).join(" ")}
    />
  );
};

export default GlassButton;
