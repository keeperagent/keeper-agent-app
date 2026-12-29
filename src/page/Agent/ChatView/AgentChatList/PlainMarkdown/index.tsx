import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const REMARK_PLUGINS = [remarkGfm];
const NO_ELEMENTS: string[] = [];

// only the words of an agent message, example: "I'm your **Risk Manager**" => "I'm your Risk Manager"
const PlainMarkdown = ({ content }: { content: string }) => (
  <ReactMarkdown
    remarkPlugins={REMARK_PLUGINS}
    allowedElements={NO_ELEMENTS}
    unwrapDisallowed
  >
    {content}
  </ReactMarkdown>
);

export default memo(PlainMarkdown);
