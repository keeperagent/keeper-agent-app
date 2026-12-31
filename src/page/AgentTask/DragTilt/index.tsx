import { MutableRefObject, ReactNode, useEffect, useRef } from "react";
import { DRAG_SCALE } from "../BoardMotion/flight";

const MAX_TILT = 9;
const REST_TILT = 2;
const TILT_BY_SPEED = 0.9;
const FOLLOW_RATIO = 0.18;

type IProps = {
  tiltRef: MutableRefObject<number>; // the last tilt in degrees, read on drop
  children: ReactNode;
};

// the dragged card leans to the side it moves to, like a card held by its corner
const DragTilt = (props: IProps) => {
  const { tiltRef, children } = props;
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const card = cardRef.current;
    const parent = card?.parentElement;
    if (!card || !parent) {
      return;
    }

    let frameId = 0;
    let lastLeft = parent.getBoundingClientRect().left;
    tiltRef.current = 0;
    const draw = () => {
      const { left } = parent.getBoundingClientRect();
      const speed = left - lastLeft;
      lastLeft = left;
      const target = Math.max(
        -MAX_TILT,
        Math.min(MAX_TILT, speed * TILT_BY_SPEED + REST_TILT),
      );
      tiltRef.current += (target - tiltRef.current) * FOLLOW_RATIO;
      card.style.transform = `rotate(${tiltRef.current}deg) scale(${DRAG_SCALE})`;
      frameId = requestAnimationFrame(draw);
    };
    frameId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameId);
  }, []);

  return <div ref={cardRef}>{children}</div>;
};

export default DragTilt;
