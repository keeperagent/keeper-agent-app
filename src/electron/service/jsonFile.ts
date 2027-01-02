import path from "path";
import fs from "fs-extra";
import { removeLastTrailingSlash } from "./util";

export const writeJsonFile = async (
  folderPath: string,
  fileName: string,
  data: any,
) => {
  const filePath = `${removeLastTrailingSlash(folderPath)}/${fileName}.json`;
  await fs.writeFile(filePath, JSON.stringify(data, null, 2));
};

export const readJsonFile = async (filePath: string): Promise<any> => {
  const fileContent = await fs.readFile(filePath, "utf8");
  try {
    return JSON.parse(fileContent);
  } catch {
    throw Error(`"${path.basename(filePath)}" is not a valid JSON file`);
  }
};
