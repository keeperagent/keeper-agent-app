import { Wrapper } from "./style";

const LETTER_DELAY_MS = 28;

type IProps = {
  listText: string[];
  activeIndex: number;
};

const getPosition = (index: number, activeIndex: number): string => {
  if (index === activeIndex) {
    return "shown";
  }
  return index < activeIndex ? "above" : "below";
};

/**
 * The text of a button that has more than one state. A new text rolls in letter by letter.
 * Example: ["Save", "Saved"], activeIndex 0 -> 1: "Save" goes up, "Saved" comes from below
 */
const RollingLabel = (props: IProps) => {
  const { listText, activeIndex } = props;

  return (
    <Wrapper style={{ width: `${listText[activeIndex]?.length || 0}ch` }}>
      {listText.map((text, index) => (
        <span
          key={index}
          className={getPosition(index, activeIndex)}
          aria-hidden={index !== activeIndex}
        >
          {[...text].map((letter, letterIndex) => (
            <i
              key={letterIndex}
              style={{ transitionDelay: `${letterIndex * LETTER_DELAY_MS}ms` }}
            >
              {letter}
            </i>
          ))}
        </span>
      ))}
    </Wrapper>
  );
};

export default RollingLabel;
