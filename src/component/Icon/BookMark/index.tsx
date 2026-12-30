import { useBookMarkAnimation } from "./useBookMarkAnimation";
import { Wrapper } from "./style";

interface BookMarkIconProps {
  style?: React.CSSProperties;
  isActive?: boolean;
}

const BookMarkIcon = (props: BookMarkIconProps) => {
  const { style, isActive } = props;
  const { elementRef, firstIconStyle } = useBookMarkAnimation<HTMLDivElement>(
    Boolean(isActive),
  );

  return (
    <Wrapper ref={elementRef} style={{ ...style, ...firstIconStyle }}>
      <svg viewBox="0 0 36 36">
        <path
          className="filled"
          d="M26 6H10V18V30C10 30 17.9746 23.5 18 23.5C18.0254 23.5 26 30 26 30V18V6Z"
        />
        <path
          className="default"
          d="M26 6H10V18V30C10 30 17.9746 23.5 18 23.5C18.0254 23.5 26 30 26 30V18V6Z"
        />
        <path
          className="corner"
          d="M10 6C10 6 14.8758 6 18 6C21.1242 6 26 6 26 6C26 6 26 6 26 6H10C10 6 10 6 10 6Z"
        />
      </svg>
    </Wrapper>
  );
};

export default BookMarkIcon;
