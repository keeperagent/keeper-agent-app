import path from "path";
import fs from "fs-extra";
import { getSkillDirPath } from "@/electron/service/agentSkill";
import { logEveryWhere } from "@/electron/service/util";
import {
  BUILT_IN_SKILLS,
  parseSkillFrontmatter,
} from "../skills/builtInSkills";

const SKILL_MD_FILENAME = "SKILL.md";

export const installBuiltInSkills = async (): Promise<void> => {
  for (const { folderName, content } of BUILT_IN_SKILLS) {
    try {
      const skillPath = path.join(
        getSkillDirPath(folderName),
        SKILL_MD_FILENAME,
      );
      const isExist = await fs.pathExists(skillPath);
      if (isExist) {
        const installedContent = await fs.readFile(skillPath, "utf-8");
        const installed = parseSkillFrontmatter(installedContent);
        if (installed.version === parseSkillFrontmatter(content).version) {
          continue;
        }
      }
      await fs.outputFile(skillPath, content, "utf-8");
    } catch (err: any) {
      logEveryWhere({
        message: `[AgentSkill] installBuiltInSkills ${folderName} error: ${err?.message}`,
      });
    }
  }
};
