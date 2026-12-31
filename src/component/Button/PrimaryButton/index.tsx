import { useEffect, useRef, useState } from "react";
import RollingLabel from "../RollingLabel";
import { PrimaryButtonWrapper } from "./style";

interface PrimaryButtonProps {
  text: string;
  successText: string;
  pendingText?: string; // only for slow work, e.g. "Signing in"
  isPending: boolean;
  isSuccess: boolean;
  shakeKey: number; // change it (e.g. a counter) to shake the button
  onClick: () => void;
}

const PrimaryButton = (props: PrimaryButtonProps) => {
  const {
    text,
    successText,
    pendingText,
    isPending,
    isSuccess,
    shakeKey,
    onClick,
  } = props;
  const [isShaking, setIsShaking] = useState(false);
  const lastShakeKeyRef = useRef(shakeKey);

  useEffect(() => {
    if (lastShakeKeyRef.current === shakeKey) {
      return;
    }
    lastShakeKeyRef.current = shakeKey;
    setIsShaking(true);
  }, [shakeKey]);

  const isWaiting = isPending && !isSuccess && Boolean(pendingText);
  const listText = [text, pendingText || text, successText];
  let activeIndex = 0;
  if (isSuccess) {
    activeIndex = 2;
  } else if (isWaiting) {
    activeIndex = 1;
  }

  const onPress = () => {
    if (isPending || isSuccess) {
      return;
    }
    onClick();
  };

  const listClass = [
    isPending || isSuccess ? "busy" : "",
    isWaiting ? "waiting" : "",
    isSuccess ? "success" : "",
    isShaking ? "shaking" : "",
  ];

  return (
    <PrimaryButtonWrapper
      type="button"
      className={listClass.filter(Boolean).join(" ")}
      aria-label={listText[activeIndex]}
      onClick={onPress}
    >
      <span className="light" />
      <span className="flash" onAnimationEnd={() => setIsShaking(false)} />
      <RollingLabel listText={listText} activeIndex={activeIndex} />
    </PrimaryButtonWrapper>
  );
};

export default PrimaryButton;
