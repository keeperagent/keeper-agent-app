import { useTranslation } from "@/hook";
import { useBookMarkAnimation } from "@/component/Icon/BookMark/useBookMarkAnimation";
import RollingLabel from "../RollingLabel";
import { BookMarkButtonWrapper } from "./style";

interface BookmarkButtonProps {
  isSaved: boolean; // false: purple, there is something to save
  onClick?: () => void;
}

const BookMarkButton = (props: BookmarkButtonProps) => {
  const { isSaved, onClick } = props;
  const { translate } = useTranslation();
  const { elementRef, firstIconStyle } =
    useBookMarkAnimation<HTMLButtonElement>(isSaved);

  return (
    <BookMarkButtonWrapper
      ref={elementRef}
      type="button"
      className={isSaved ? "saved" : ""}
      style={firstIconStyle}
      onClick={onClick}
    >
      <div className="icon">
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
      </div>

      <RollingLabel
        listText={[translate("workflow.save"), translate("workflow.saved")]}
        activeIndex={isSaved ? 1 : 0}
      />
    </BookMarkButtonWrapper>
  );
};

export default BookMarkButton;
