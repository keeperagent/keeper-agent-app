// URL policy for browser_session_start / browser_goto.
import _ from "lodash";

export type UrlCheck = { ok: true } | { ok: false; reason: string };

// "app.uniswap.org" is allowed by "uniswap.org" and by "app.uniswap.org"
const hostMatches = (host: string, allowedHost: string): boolean => {
  const allowed = allowedHost.toLowerCase().replace(/^www\./, "");
  return host === allowed || host.endsWith(`.${allowed}`);
};

// hosts written in the user's prompt ("app.uniswap.org", "https://x.y/path")
const extractHosts = (text: string): string[] => {
  return text
    .toLowerCase()
    .split(/[^a-z0-9.-]+/) // split on anything that can't be in a host name
    .map((word) => _.trim(word, ".")) // "uniswap.org." at the end of a sentence
    .filter((word) => /\.[a-z]+$/.test(word)); // ends like ".org", so not "0.1"
};

export const checkBrowserUrl = (
  rawUrl: string,
  context: { promptText: string; allowedHosts: string[] },
): UrlCheck => {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "Not a valid URL." };
  }

  if (url.protocol !== "https:") {
    return {
      ok: false,
      reason: `Only https:// pages can be opened (got ${url.protocol}).`,
    };
  }

  const allowedHosts = [
    ...extractHosts(context.promptText),
    ...context.allowedHosts,
  ];
  const isAllowed = allowedHosts.some((allowedHost) =>
    hostMatches(url.hostname, allowedHost),
  );
  if (!isAllowed) {
    return {
      ok: false,
      reason: `${url.hostname} is not in the request or the hosts approved in the plan. Ask the user to approve it.`,
    };
  }

  return { ok: true };
};
