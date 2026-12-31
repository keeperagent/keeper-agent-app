import { CSSProperties } from "react";

// from left to right
const LIST_BAR = ["M2 23V12", "M7 23V14", "M12 23V9", "M17 23V12", "M22 23V8"];
// from top to bottom
const LIST_TEXT_LINE = ["M7 6H12", "M7 10H17", "M7 14H17"];

// example: the third bar starts to grow a bit later than the second
const getOrderStyle = (index: number) =>
  ({ "--order": index }) as CSSProperties;

// same shapes as ChartIcon and CommentIcon, but every part can move alone
export const TradeIcon = () => (
  <svg viewBox="0 0 24 24">
    {LIST_BAR.map((path, index) => (
      <path
        key={path}
        className="part bar"
        pathLength={1}
        style={getOrderStyle(index)}
        d={path}
      />
    ))}
    <path
      className="part trend"
      pathLength={1}
      d="M1 5l2.3 2.3c.9.9 2.5.9 3.4 0L10.3 3.7c1-1 2.5-1 3.4 0l1.6 1.6c.9.9 2.5.9 3.4 0L23 1"
    />
  </svg>
);

export const ChatIcon = () => (
  <svg viewBox="0 0 24 24" className="chat">
    <path
      className="bubble"
      d="M4 1H20a3 3 0 0 1 3 3V16a3 3 0 0 1-3 3H17.1a3 3 0 0 0-1.9.7L12 22.5 8.8 19.7a3 3 0 0 0-1.9-.7H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Z"
    />
    {LIST_TEXT_LINE.map((path, index) => (
      <path
        key={path}
        className="part text-line"
        pathLength={1}
        style={getOrderStyle(index)}
        d={path}
      />
    ))}
  </svg>
);
