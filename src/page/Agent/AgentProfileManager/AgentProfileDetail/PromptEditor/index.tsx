import { ReactNode } from "react";
import { Spin } from "antd";
import CodeEditor from "@/component/CodeEditor";
import { PromptEditorWrapper } from "./style";

type Props = {
  value: string | null;
  onChange?: (value: string) => void;
  note?: string;
  action?: ReactNode;
};

const PromptEditor = ({ value, onChange, note, action }: Props) => {
  if (value === null) {
    return (
      <PromptEditorWrapper>
        <div className="loading-center">
          <Spin />
        </div>
      </PromptEditorWrapper>
    );
  }

  return (
    <PromptEditorWrapper>
      <div className="prompt-header">{action}</div>

      {note && <span className="prompt-note">{note}</span>}

      <div className="prompt-editor">
        <CodeEditor
          value={value}
          onChange={onChange}
          language="markdown"
          height="100%"
          minHeight="200px"
          theme="dark"
          fontSize={13}
          readOnly={!onChange}
        />
      </div>
    </PromptEditorWrapper>
  );
};

export default PromptEditor;
