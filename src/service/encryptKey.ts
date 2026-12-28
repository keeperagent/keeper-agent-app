// "yes", "ok, run it" or "no thanks" is an answer to the agent, not a key
const COMMON_REPLY =
  /^(yes|no|ok|okay|sure|cancel|stop|continue)(?=[\s,.!]|$)/i;

// Used by the chat in the app and by the Telegram chat, after the agent asked for the key
export const looksLikeEncryptKey = (text: string): boolean => {
  if (COMMON_REPLY.test(text)) {
    return false;
  }
  if (text.length > 128) {
    return false;
  }
  if (text.includes("?")) {
    return false;
  }
  // Multiple sentences suggest conversational text
  if (/[.!]\s+[A-Z]/.test(text)) {
    return false;
  }
  // Real keys are compact, more than 5 words is almost certainly conversational
  const wordCount = text.trim().split(/\s+/).length;
  if (wordCount > 5) {
    return false;
  }
  return true;
};
