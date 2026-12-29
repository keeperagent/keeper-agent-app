import _ from "lodash";
import { ISetting, IWorkflowVariable, SETTING_TYPE } from "@/electron/type";
import { settingDB } from "@/electron/database/setting";
import { encryptionService } from "./encrypt";
import { masterPasswordManager } from "./masterPassword";

// how a global variable is saved in the "data" column of the Settings table
type ISavedVariable = {
  label?: string;
  value?: string; // encrypted with the master password when isSecret is true
  isSecret?: boolean;
};

const parseSavedVariable = (data?: string): ISavedVariable =>
  JSON.parse(data || "{}");

const encryptValue = (value: string): string => {
  if (!value) {
    return "";
  }
  if (!masterPasswordManager.isMasterPasswordSet()) {
    throw new Error("App is locked, unlock it to save a secret variable");
  }
  const encryptedValue = encryptionService.encryptData(value);
  if (!encryptedValue) {
    throw new Error("Can not encrypt this variable");
  }
  return encryptedValue;
};

// the whole name only: "KEY" is not used by a workflow that has "{{API_KEY}}"
const isNameUsed = (name: string, text: string): boolean =>
  new RegExp(`(?<![\\w$])${_.escapeRegExp(name)}(?![\\w$])`).test(text);

/**
 * Encrypts the value of a secret global variable before it is saved. Other settings stay the same.
 * The UI never gets a secret value, so an empty value means "keep the old one".
 */
export const encryptGlobalVariable = async <T extends Partial<ISetting>>(
  setting: T,
): Promise<T> => {
  if (setting?.type !== SETTING_TYPE.WORKFLOW_GLOBAL_VARIABLE) {
    return setting;
  }

  const newVariable = parseSavedVariable(setting.data);
  let oldVariable: ISavedVariable = {};
  if (setting.id) {
    const [oldSetting, err] = await settingDB.getOneSetting(setting.id);
    if (err) {
      throw err;
    }
    oldVariable = parseSavedVariable(oldSetting?.data);
  }

  if (!newVariable.isSecret) {
    if (oldVariable.isSecret && !newVariable.value) {
      throw new Error("Type the value again to turn Secret off");
    }
    return setting;
  }

  let value = "";
  if (newVariable.value) {
    value = encryptValue(newVariable.value);
  } else if (oldVariable.isSecret) {
    value = oldVariable.value || "";
  }
  return { ...setting, data: JSON.stringify({ ...newVariable, value }) };
};

/**
 * The global variables of a run, with the real values of the secret ones.
 * A secret that can't be opened stops the run only when the workflow uses it.
 */
export const decryptListGlobalVariable = (
  listSetting: ISetting[],
  workflowData: string,
): [IWorkflowVariable[], Error | null] => {
  const listVariable: IWorkflowVariable[] = [];

  for (const setting of listSetting) {
    const variable = setting.workflowGlobalVariable;
    if (!variable?.variable) {
      continue;
    }
    if (!variable.isSecret) {
      listVariable.push(variable);
      continue;
    }

    const encryptedValue = parseSavedVariable(setting.data).value;
    const value = encryptedValue
      ? encryptionService.decryptData(encryptedValue)
      : "";
    const isOpened = Boolean(value) || !encryptedValue;
    if (isOpened) {
      listVariable.push({ ...variable, value });
    } else if (isNameUsed(variable.variable, workflowData)) {
      const reason = masterPasswordManager.isMasterPasswordSet()
        ? "it can't be decrypted, type its value again"
        : "app is locked, unlock it and run again";
      return [
        [],
        new Error(
          `Can not read secret variable ${variable.variable}: ${reason}`,
        ),
      ];
    }
  }

  return [listVariable, null];
};
