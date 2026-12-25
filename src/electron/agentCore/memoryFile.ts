export const MAIN_AGENT_MEMORY_FILE = "AGENT.md";

type MemoryOwner = {
  id?: number | null;
  isMainAgent?: boolean | null;
};

export const getAgentMemoryFile = (owner?: MemoryOwner | null): string => {
  if (!owner?.id || owner.isMainAgent) {
    return MAIN_AGENT_MEMORY_FILE;
  }
  return `AGENT_PROFILE_${owner.id}.md`;
};
