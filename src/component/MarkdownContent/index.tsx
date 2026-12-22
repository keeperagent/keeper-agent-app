import { memo, ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { sendOpenExternalLink } from "@/hook";

// Shared by the Agent chat and the Workflow Agent panel

const REMARK_PLUGINS = [remarkGfm];

const markdownComponents = {
  a: ({ href, children }: { href?: string; children?: ReactNode }) => (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
        sendOpenExternalLink(href);
      }}
    >
      {children}
    </a>
  ),
};

const MarkdownContent = ({ content }: { content: string }) => (
  <div className="markdown-content">
    <ReactMarkdown
      remarkPlugins={REMARK_PLUGINS}
      components={markdownComponents}
    >
      {content}
    </ReactMarkdown>
  </div>
);

export default memo(MarkdownContent);
