import { useEffect, useState } from "react";
import { DeleteButtonWrapper } from "./style";

const ANIMATION_TIME_MS = 3200;

// reference: https://dribbble.com/shots/10276145-Trash-Delete-Button

interface DeleteButtonProps {
  disabled?: boolean;
  style?: React.CSSProperties;
  loading?: boolean;
  text: string;
  onClick?: any;
}

const DeleteButton = (props: DeleteButtonProps) => {
  const { style, disabled, loading = false, text, onClick } = props;
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    if (loading) {
      setIsAnimating(true);
    }
  }, [loading]);

  useEffect(() => {
    if (!isAnimating) {
      return;
    }
    const timer = setTimeout(() => setIsAnimating(false), ANIMATION_TIME_MS);
    return () => clearTimeout(timer);
  }, [isAnimating]);

  return (
    <DeleteButtonWrapper
      className={isAnimating ? "delete" : ""}
      onClick={onClick}
      style={style}
      disabled={disabled && !isAnimating}
      isLoading={loading}
    >
      <div className="trash">
        <div className="top">
          <div className="paper"></div>
        </div>

        <div className="box"></div>
      </div>

      <span>{text}</span>
    </DeleteButtonWrapper>
  );
};

export default DeleteButton;
