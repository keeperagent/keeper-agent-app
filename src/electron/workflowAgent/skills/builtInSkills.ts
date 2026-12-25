// Built-in Workflow Agent skills. PURE MODULE.
// Each skill ships as a SKILL.md bundled with the app and is copied to the
// skills folder (service/installBuiltInSkills.ts). After editing a skill, raise
// its `version`, or users keep the old one.
import skipAndConditions from "./content/wfa-skip-and-conditions.md?raw";
import chainAndWallet from "./content/wfa-chain-and-wallet.md?raw";

export type SkillLoadMode = "always" | "on-demand";

export type BuiltInSkill = {
  folderName: string;
  content: string;
};

export const BUILT_IN_SKILLS: BuiltInSkill[] = [
  {
    folderName: "wfa-skip-and-conditions",
    content: skipAndConditions,
  },
  {
    folderName: "wfa-chain-and-wallet",
    content: chainAndWallet,
  },
];

export type SkillFrontmatter = {
  name: string;
  description: string;
  load: SkillLoadMode;
  version: string;
};

// Reads the frontmatter block. `load:` and `version:` are our own keys (the
// generic skill parser only reads name and description); any `load:` but
// "always" is on-demand.
export const parseSkillFrontmatter = (markdown: string): SkillFrontmatter => {
  const frontmatter = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const readKey = (key: string): string => {
    const line = (frontmatter?.[1] || "")
      .split(/\r?\n/)
      .find((text) => text.startsWith(`${key}:`));
    return line ? line.slice(key.length + 1).trim() : "";
  };
  return {
    name: readKey("name"),
    description: readKey("description"),
    load: readKey("load") === "always" ? "always" : "on-demand",
    version: readKey("version"),
  };
};

// the body after the frontmatter, for building the system prompt
export const getSkillBody = (markdown: string): string =>
  markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "").trim();

export const isBuiltInSkillFolder = (folderName: string): boolean =>
  BUILT_IN_SKILLS.some((skill) => skill.folderName === folderName);
