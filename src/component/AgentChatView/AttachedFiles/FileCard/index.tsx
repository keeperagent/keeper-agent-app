import { RefObject, useLayoutEffect, useRef, useState } from "react";
import { Tooltip } from "antd";
import { CloseIcon } from "@/component/Icon";
import { useTranslation } from "@/hook";
import type { AttachedFile } from "../index";
import { playEnter, playLeave, playShake } from "./animation";
import { Wrapper } from "./style";

type IProps = {
  file: AttachedFile;
  // milliseconds to wait before the card comes in, so many files come one after another
  enterDelay: number;
  isLastFile: boolean;
  attachButtonRef: RefObject<HTMLButtonElement | null>;
  onPreview: () => void;
  onRemove: () => void;
};

const getDisplayExtension = (file: AttachedFile): string =>
  file.extension ? file.extension.toUpperCase() : "FILE";

// the tooltip shows only when the name is cut
const FileName = ({ name }: { name: string }) => {
  const nameRef = useRef<HTMLSpanElement>(null);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);

  const onOpenChange = (open: boolean) => {
    const element = nameRef.current;
    const isCut = Boolean(element && element.scrollWidth > element.clientWidth);
    setIsTooltipOpen(open && isCut);
  };

  return (
    <Tooltip title={name} open={isTooltipOpen} onOpenChange={onOpenChange}>
      <span ref={nameRef} className="name">
        {name}
      </span>
    </Tooltip>
  );
};

const FileCard = (props: IProps) => {
  const { file, enterDelay, isLastFile, attachButtonRef, onPreview, onRemove } =
    props;
  const { translate } = useTranslation();
  const slotRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // before the first paint, so the card is never seen in its place too early
  useLayoutEffect(() => {
    if (!cardRef.current) {
      return;
    }
    const button = file.isPicked ? attachButtonRef.current : null;
    const animation = playEnter(cardRef.current, button, enterDelay);
    // one shake for all files that come together
    if (button && enterDelay === 0) {
      playShake(button);
    }
    return () => animation?.cancel();
  }, []);

  useLayoutEffect(() => {
    if (file.isRemoving && slotRef.current && cardRef.current) {
      playLeave(slotRef.current, cardRef.current, isLastFile);
    }
  }, [file.isRemoving]);

  const isImage = file.type === "image";
  const className = [isImage ? "image" : "file", file.isRemoving && "removing"]
    .filter(Boolean)
    .join(" ");

  return (
    <Wrapper ref={slotRef} className={className}>
      <div ref={cardRef} className="card">
        {isImage ? (
          <div className="preview" onClick={onPreview}>
            {file.previewUrl ? (
              <img src={file.previewUrl} alt={file.name} />
            ) : (
              <span className="extension late">
                {getDisplayExtension(file)}
              </span>
            )}
          </div>
        ) : (
          <div className="info">
            <span className="extension">{getDisplayExtension(file)}</span>
            <FileName name={file.name} />
          </div>
        )}

        <button
          type="button"
          className="remove"
          onClick={onRemove}
          aria-label={translate("agent.removeAttachment")}
        >
          <CloseIcon width={10} height={10} color="currentColor" />
        </button>
      </div>
    </Wrapper>
  );
};

export default FileCard;
