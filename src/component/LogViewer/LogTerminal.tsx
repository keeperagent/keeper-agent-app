import { useEffect, useRef } from "react";
import { ITerminalOptions, Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { ILogMessage } from "@/redux/systemLog";
import { formatLogLine } from "./formatLogLine";
import "@xterm/xterm/css/xterm.css";

const HIDE_CURSOR = "\x1b[?25l";
// clears the screen and the lines above it. Unlike terminal.clear(), it waits for the lines written before it
const CLEAR_TERMINAL = "\x1b[2J\x1b[3J\x1b[H";
const FIT_DELAY_MS = 100;

const TERMINAL_OPTIONS: ITerminalOptions = {
  scrollback: 5000,
  convertEol: true, // an error with several lines: each one starts on the left
  fontSize: 13,
  lineHeight: 1.4,
  fontFamily: "JetBrains Mono, monospace",
  cursorBlink: false,
  allowTransparency: true,
  allowProposedApi: false,
  theme: {
    background: "rgba(12, 12, 12, 0)",
    foreground: "#dadada",
    selectionBackground: "rgb(92, 122, 234, 0.3)",
    black: "#1a1a1a",
    red: "#ff5f5f",
    green: "#5faf5f",
    yellow: "#ffd700",
    blue: "#5f87d7",
    magenta: "#d787ff",
    cyan: "#5fffff",
    white: "#dadada",
    brightBlack: "#626262",
    brightRed: "#ff8787",
    brightGreen: "#87d787",
    brightYellow: "#ffff87",
    brightBlue: "#87afff",
    brightMagenta: "#d787ff",
    brightCyan: "#afffff",
    brightWhite: "#ffffff",
  },
};

type IProps = {
  logs: ILogMessage[];
  viewKey: string; // changes when the user searches, switches the filter or opens another workflow
};

const LogTerminal = (props: IProps) => {
  const { logs, viewKey } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  // what the terminal shows now: which view, and its last line
  const writtenViewKeyRef = useRef("");
  const lastWrittenIdRef = useRef<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const terminal = new Terminal(TERMINAL_OPTIONS);
    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);
    terminal.open(container);
    terminal.write(HIDE_CURSOR);
    terminalRef.current = terminal;
    lastWrittenIdRef.current = null; // the effect below writes all lines

    // The window, the sidebar or full screen changed the size. Fit once, when it stopped changing
    let fitTimeout: ReturnType<typeof setTimeout> | undefined;
    const resizeObserver = new ResizeObserver(() => {
      clearTimeout(fitTimeout);
      fitTimeout = setTimeout(() => fitAddon.fit(), FIT_DELAY_MS);
    });
    resizeObserver.observe(container);
    const firstFit = requestAnimationFrame(() => fitAddon.fit());

    return () => {
      resizeObserver.disconnect();
      clearTimeout(fitTimeout);
      cancelAnimationFrame(firstFit);
      terminal.dispose();
      terminalRef.current = null;
    };
  }, []);

  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal) {
      return;
    }

    const isSameView = writtenViewKeyRef.current === viewKey;
    const lastIndex = isSameView
      ? logs.findIndex((log) => log.id === lastWrittenIdRef.current)
      : -1;
    writtenViewKeyRef.current = viewKey;
    lastWrittenIdRef.current = logs[logs.length - 1]?.id || null;

    const newLines = logs
      .slice(lastIndex + 1)
      .map((log) => `${formatLogLine(log)}\r\n`)
      .join("");
    if (lastIndex === -1) {
      // other lines than before: write everything again
      terminal.write(CLEAR_TERMINAL + newLines, () =>
        terminal.scrollToBottom(),
      );
    } else if (newLines) {
      // the terminal follows new lines by itself, but not when the user scrolled up
      terminal.write(newLines);
    }
  }, [logs, viewKey]);

  return (
    <div className="terminal-wrapper">
      <div ref={containerRef} className="terminal-container" />
    </div>
  );
};

export default LogTerminal;
