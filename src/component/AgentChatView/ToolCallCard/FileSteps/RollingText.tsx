import { useEffect, useState } from "react";
import { RollingWrapper } from "./style";

type IProps = {
  text: string;
};

// the new text comes up from below and pushes the old one out
const RollingText = (props: IProps) => {
  const { text } = props;
  const [shown, setShown] = useState({ text, previousText: "", step: 0 });

  useEffect(() => {
    setShown((current) =>
      current.text === text
        ? current
        : { text, previousText: current.text, step: current.step + 1 },
    );
  }, [text]);

  return (
    <RollingWrapper title={shown.text}>
      {shown.previousText && (
        <span
          key={`old-${shown.step}`}
          className="roll-text roll-old"
          aria-hidden
        >
          {shown.previousText}
        </span>
      )}
      <span
        key={`new-${shown.step}`}
        className={`roll-text ${shown.step > 0 ? "roll-new" : ""}`}
      >
        {shown.text}
      </span>
    </RollingWrapper>
  );
};

export default RollingText;
