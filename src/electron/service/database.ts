import { execFile } from "child_process";
import fs from "fs-extra";
import dayjs from "dayjs";
import path from "path";
import { app } from "electron";
import { db } from "@/electron/database";
import { TEMP_FOLDER, FILE_KEY } from "@/electron/constant";
import { getDbPath } from "@/electron/database/common";
import { removeLastTrailingSlash, logEveryWhere } from "./util";
import { encryptionService } from "./encrypt";

const tempFolder = removeLastTrailingSlash(
  path.join(app.getPath("userData"), TEMP_FOLDER),
);

const safetyCopyPath = path.join(
  app.getPath("userData"),
  "ka_app_before_restore.db",
);

const runSqlite = (
  listCommand: string[],
  errorMessage: string,
): Promise<Error | null> => {
  const args = ["-bail", getDbPath(), ".timeout 5000", ...listCommand];
  return new Promise((resolve) => {
    execFile("sqlite3", args, (err, _stdout, stderr) => {
      if (!err) {
        resolve(null);
        return;
      }
      const lineNumber = stderr.match(/near line \d+/)?.[0] || "";
      logEveryWhere({
        message: `runSqlite() error: ${errorMessage}, code: ${err.code} ${lineNumber}`,
      });
      resolve(Error(errorMessage));
    });
  });
};

const exportDatabase = async (folderPath: string): Promise<Error | null> => {
  const tempFilePath = path.join(tempFolder, "export.sql");

  try {
    const err = await runSqlite(
      [`.output "${tempFilePath}"`, ".dump"],
      "Can not back up the database",
    );
    if (err) {
      return err;
    }

    // encrypt file (FILE_KEY so export can be shared between users)
    const sqlCommand = await fs.readFile(tempFilePath, "utf8");
    const encryptedSql = encryptionService.encryptData(sqlCommand, FILE_KEY);
    // the time is in the name, so an export never replaces an older backup
    const fileName = `database_${dayjs().format("YYYY-MM-DD_HH-mm-ss")}.txt`;
    await fs.writeFile(
      `${removeLastTrailingSlash(folderPath)}/${fileName}`,
      encryptedSql,
    );
    return null;
  } catch (err: any) {
    logEveryWhere({ message: `exportDatabase() error: ${err?.message}` });
    return err;
  } finally {
    await fs.remove(tempFilePath);
  }
};

const replaceAllData = async (sqlFilePath: string): Promise<Error | null> => {
  try {
    await db.drop();
  } catch (err: any) {
    logEveryWhere({ message: `replaceAllData() error: ${err?.message}` });
    return err;
  }
  return runSqlite(
    [`.read "${sqlFilePath}"`],
    "Can not restore the database, your old data is kept",
  );
};

const importDatabase = async (filePath: string): Promise<Error | null> => {
  const tempFilePath = path.join(tempFolder, "import.sql");

  try {
    if (!fs.existsSync(filePath)) {
      return Error("file does not exist");
    }

    const encryptedSql = await fs.readFile(filePath, "utf8");
    const decryptedSql = encryptionService.decryptData(encryptedSql, FILE_KEY);
    if (!decryptedSql) {
      return Error("This is not a valid backup file");
    }
    await fs.writeFile(tempFilePath, decryptedSql);

    await fs.writeFile(safetyCopyPath, "", { mode: 0o600 });
    const copyErr = await runSqlite(
      [`.backup "${safetyCopyPath}"`],
      "Can not copy the current database, nothing was changed",
    );
    if (copyErr) {
      await fs.remove(safetyCopyPath);
      return copyErr;
    }

    const err = await replaceAllData(tempFilePath);
    if (err) {
      const putBackErr = await runSqlite(
        [`.restore "${safetyCopyPath}"`],
        `Can not restore the database. Your old data is in this file: ${safetyCopyPath}`,
      );
      if (putBackErr) {
        return putBackErr; // the copy is not deleted, it is the only one left
      }
    }

    await fs.remove(safetyCopyPath);
    return err;
  } catch (err: any) {
    logEveryWhere({ message: `importDatabase() error: ${err?.message}` });
    return err;
  } finally {
    await fs.remove(tempFilePath);
  }
};

export { exportDatabase, importDatabase };
