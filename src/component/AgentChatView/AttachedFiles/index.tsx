import { RefObject, useEffect, useRef, useState, Fragment } from "react";
import { Modal } from "antd";
import { useReadFileAsDataUrl } from "@/hook";
import FileCard from "./FileCard";
import { AttachedFilesWrapper } from "./style";

export type AttachedFile = {
  id: string; // the same file can be added twice, so the path is not enough
  path: string;
  name: string;
  extension: string; // e.g. "pdf", "jpg"
  type: "image" | "other";
  previewUrl?: string; // only set when we can show an image preview
  isTemp?: boolean; // true for clipboard-pasted images saved to ka_temp
  isPicked?: boolean; // true when it comes from the attach button, not from paste or drag
  isRemoving?: boolean; // the remove animation is playing, the file is not sent anymore
};

type AttachedFilesProps = {
  files: AttachedFile[];
  onRemove: (fileId: string) => void;
  attachButtonRef: RefObject<HTMLButtonElement | null>;
};

// milliseconds
const ENTER_DELAY_STEP = 70;
const MAX_ENTER_DELAY = 420;

const AttachedFiles = ({
  files,
  onRemove,
  attachButtonRef,
}: AttachedFilesProps) => {
  const { readFileAsDataUrl } = useReadFileAsDataUrl();
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState<string>("");

  const previousCountRef = useRef(0);

  useEffect(() => {
    previousCountRef.current = files.length;
  }, [files.length]);

  // 3 new files next to 2 old ones wait 0, 70 and 140 milliseconds
  const getEnterDelay = (index: number): number => {
    const newFileIndex = Math.max(0, index - previousCountRef.current);
    return Math.min(newFileIndex * ENTER_DELAY_STEP, MAX_ENTER_DELAY);
  };

  const handleImageClick = async (file: AttachedFile) => {
    if (file.previewUrl) {
      setPreviewName(file.name);
      setPreviewSrc(file.previewUrl);
      return;
    }

    const dataUrl = await readFileAsDataUrl(file.path);
    if (dataUrl) {
      setPreviewName(file.name);
      setPreviewSrc(dataUrl);
    }
  };

  if (files.length === 0) {
    return null;
  }

  return (
    <Fragment>
      <AttachedFilesWrapper>
        {files.map((file, index) => (
          <FileCard
            key={file.id}
            file={file}
            enterDelay={getEnterDelay(index)}
            isLastFile={files.every((fileItem) => fileItem.isRemoving)}
            attachButtonRef={attachButtonRef}
            onPreview={() => handleImageClick(file)}
            onRemove={() => onRemove(file.id)}
          />
        ))}
      </AttachedFilesWrapper>

      <Modal
        open={Boolean(previewSrc)}
        footer={null}
        onCancel={() => setPreviewSrc(null)}
        title={previewName}
        width="auto"
        style={{ top: "5rem", maxWidth: "60vw" }}
      >
        {previewSrc && (
          <img
            src={previewSrc}
            alt={previewName}
            style={{
              maxWidth: "100%",
              borderRadius: "var(--border-radius)",
              margin: "var(--margin-top) 0",
            }}
          />
        )}
      </Modal>
    </Fragment>
  );
};

export default AttachedFiles;
