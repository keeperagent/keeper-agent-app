import { ReactNode } from "react";
import { ArrowRightIcon } from "@/component/Icon";
import { Wrapper } from "./style";

type IProps = {
  title: string;
  description?: string;
  children: ReactNode;
  // on the right of the title
  extra?: ReactNode;
  // only for a card that can be closed
  // summary: its values in one line, for example "5 threads · 3 rounds"
  summary?: string;
  isOpen?: boolean;
  setOpen?: (payload: boolean) => void;
};

const SectionCard = (props: IProps) => {
  const {
    title,
    description,
    children,
    extra,
    summary,
    isOpen = true,
    setOpen,
  } = props;

  const heading = (
    <span className="heading">
      <span className="title">{title}</span>
      {description && <span className="description">{description}</span>}
    </span>
  );

  return (
    <Wrapper $isOpen={isOpen}>
      {setOpen ? (
        <button
          type="button"
          className="header"
          aria-expanded={isOpen}
          onClick={() => setOpen(!isOpen)}
        >
          {heading}
          {!isOpen && summary && <span className="summary">{summary}</span>}
          {extra && <div className="extra">{extra}</div>}
          <ArrowRightIcon className="arrow" />
        </button>
      ) : (
        <div className="header">
          {heading}
          {extra && <div className="extra">{extra}</div>}
        </div>
      )}

      {/* hidden, not removed: the form must still check and send these fields */}
      <div className="content">
        <div className="clip">
          <div className="body">{children}</div>
        </div>
      </div>
    </Wrapper>
  );
};

export default SectionCard;
