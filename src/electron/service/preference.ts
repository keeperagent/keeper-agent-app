import { IPreference, ILlmSetting, SETTING_TYPE } from "@/electron/type";
import { settingDB } from "@/electron/database/setting";
import { logEveryWhere } from "@/electron/service/util";
import { encryptionService } from "@/electron/service/encrypt";
import { applyAppLimits } from "@/electron/service/limit/appLimits";

class PreferenceService {
  private readPreference = async (type: string): Promise<any> => {
    const [setting, err] = await settingDB.getSettingByType(type);
    if (err) {
      throw err;
    }
    try {
      return JSON.parse(setting?.data || "{}");
    } catch {
      return {};
    }
  };

  private writePreference = async (
    type: string,
    blobData: any,
  ): Promise<void> => {
    const [, err] = await settingDB.upsertSettingByType(
      type,
      JSON.stringify(blobData),
    );
    if (err) {
      throw err;
    }
  };

  private patchSetting = async (type: string, patch: object): Promise<void> => {
    const current = await this.readPreference(type);
    await this.writePreference(type, { ...current, ...patch });
  };

  getOnePreference = async (): Promise<[IPreference | null, Error | null]> => {
    try {
      const [
        [generalResult],
        [llmResult],
        [telegramResult],
        [dexResult],
        [masterPwResult],
      ] = await Promise.all([
        settingDB.getSettingByType(SETTING_TYPE.GENERAL_SETTING),
        settingDB.getSettingByType(SETTING_TYPE.LLM_SETTING),
        settingDB.getSettingByType(SETTING_TYPE.TELEGRAM_SETTING),
        settingDB.getSettingByType(SETTING_TYPE.DEX_SETTING),
        settingDB.getSettingByType(SETTING_TYPE.MASTER_PASSWORD_SETTING),
      ]);
      if (!generalResult) {
        return [null, null];
      }

      const general = generalResult?.generalSetting || {};
      const llm = llmResult?.llmSetting || {};
      const dex = dexResult?.dexSetting || {};
      const telegram = telegramResult?.telegramSetting || {};
      const masterPw = masterPwResult?.masterPasswordSetting || {};

      const preference: IPreference = {
        id: generalResult?.id,
        ...general,
        ...llm,
        ...dex,
        ...telegram,
        masterPasswordVerifier: masterPw.masterPasswordVerifier,
      };

      return [preference, null];
    } catch (err: any) {
      logEveryWhere({ message: `getOnePreference() error: ${err?.message}` });
      return [null, err];
    }
  };

  getLlmSetting = async (): Promise<[ILlmSetting | null, Error | null]> => {
    try {
      const [setting] = await settingDB.getSettingByType(
        SETTING_TYPE.LLM_SETTING,
      );
      return [setting?.llmSetting || null, null];
    } catch (err: any) {
      logEveryWhere({ message: `getLlmSetting() error: ${err?.message}` });
      return [null, err];
    }
  };

  getMasterPasswordVerifier = async (): Promise<[string, Error | null]> => {
    try {
      const parsed = await this.readPreference(
        SETTING_TYPE.MASTER_PASSWORD_SETTING,
      );
      return [parsed.masterPasswordVerifier || "", null];
    } catch (err: any) {
      logEveryWhere({
        message: `getMasterPasswordVerifier() error: ${err?.message}`,
      });
      return ["", err];
    }
  };

  updatePreference = async (
    preference: IPreference,
  ): Promise<[IPreference | null, Error | null]> => {
    try {
      const updates: Promise<void>[] = [];

      const patchPlain = (keys: (keyof IPreference)[]) =>
        Object.fromEntries(
          keys
            .filter((key) => preference[key] !== undefined)
            .map((key) => [key, preference[key]]),
        );

      const patchEncrypted = (keys: (keyof IPreference)[]) =>
        Object.fromEntries(
          keys
            .filter((key) => preference[key] !== undefined)
            .map((key) => [
              key,
              preference[key]
                ? encryptionService.encryptData(preference[key] as string)
                : "",
            ]),
        );

      // General setting
      const generalKeys: (keyof IPreference)[] = [
        "nodeBlackList",
        "hideMinimap",
        "deviceId",
        "isStopAllSchedule",
        "isStopAllAgentTask",
        "dayResetJobStatus",
        "maxLogAge",
        "maxHistoryLogAge",
        "customChromePath",
        "maxConcurrentWorkflows",
        "maxBrowsers",
        "maxBackgroundAgents",
        "isScreenCaptureProtectionOn",
      ];
      if (generalKeys.some((key) => preference[key] !== undefined)) {
        updates.push(
          this.patchSetting(
            SETTING_TYPE.GENERAL_SETTING,
            patchPlain(generalKeys),
          ),
        );
      }

      // LLM setting (API keys encrypted)
      const llmPlainKeys: (keyof IPreference)[] = [
        "openAIModel",
        "anthropicModel",
        "googleGeminiModel",
        "openAIBackgroundModel",
        "anthropicBackgroundModel",
        "googleGeminiBackgroundModel",
        "disabledTools",
        "isMcpServerOn",
        "mcpServerPort",
        "openRouterModel",
        "ollamaBaseUrl",
        "ollamaModel",
        "useClaudeCLI",
        "useCodexCLI",
      ];
      const llmEncryptedKeys: (keyof IPreference)[] = [
        "openAIApiKey",
        "anthropicApiKey",
        "googleGeminiApiKey",
        "tavilyApiKey",
        "exaApiKey",
        "openRouterApiKey",
      ];
      const llmKeys = [...llmPlainKeys, ...llmEncryptedKeys];
      if (llmKeys.some((key) => preference[key] !== undefined)) {
        updates.push(
          this.patchSetting(SETTING_TYPE.LLM_SETTING, {
            ...patchPlain(llmPlainKeys),
            ...patchEncrypted(llmEncryptedKeys),
          }),
        );
      }

      const dexKeys = ["jupiterApiKeys", "dflowApiKeys"] as const;
      const listChangedDexKey = dexKeys.filter(
        (key) => preference[key] !== undefined,
      );
      if (listChangedDexKey.length > 0) {
        const dexPatch = Object.fromEntries(
          listChangedDexKey.map((key) => [
            key,
            encryptionService.encryptData(
              JSON.stringify(preference[key] || []),
            ),
          ]),
        );
        updates.push(this.patchSetting(SETTING_TYPE.DEX_SETTING, dexPatch));
      }

      // Telegram setting (botTokenTelegram encrypted)
      const telegramPlainKeys: (keyof IPreference)[] = [
        "chatIdTelegram",
        "isTelegramOn",
      ];
      const telegramEncryptedKeys: (keyof IPreference)[] = ["botTokenTelegram"];
      const telegramKeys = [...telegramPlainKeys, ...telegramEncryptedKeys];
      if (telegramKeys.some((key) => preference[key] !== undefined)) {
        updates.push(
          this.patchSetting(SETTING_TYPE.TELEGRAM_SETTING, {
            ...patchPlain(telegramPlainKeys),
            ...patchEncrypted(telegramEncryptedKeys),
          }),
        );
      }

      // Master password setting
      if (preference.masterPasswordVerifier !== undefined) {
        updates.push(
          this.patchSetting(SETTING_TYPE.MASTER_PASSWORD_SETTING, {
            masterPasswordVerifier: preference.masterPasswordVerifier,
          }),
        );
      }

      await Promise.all(updates);
      const [updatedPreference, err] = await this.getOnePreference();
      if (!err) {
        applyAppLimits(updatedPreference);
      }
      return [updatedPreference, err];
    } catch (err: any) {
      logEveryWhere({ message: `updatePreference() error: ${err?.message}` });
      return [null, err];
    }
  };

  finishSetup = async (): Promise<[boolean, Error | null]> => {
    try {
      await this.patchSetting(SETTING_TYPE.GENERAL_SETTING, {
        isSetupDone: true,
      });
      return [true, null];
    } catch (err: any) {
      logEveryWhere({ message: `finishSetup() error: ${err?.message}` });
      return [false, err];
    }
  };

  updateMasterPasswordVerifier = async (
    verifier: string,
  ): Promise<[boolean, Error | null]> => {
    try {
      await this.patchSetting(SETTING_TYPE.MASTER_PASSWORD_SETTING, {
        masterPasswordVerifier: verifier,
      });
      return [true, null];
    } catch (err: any) {
      logEveryWhere({
        message: `updateMasterPasswordVerifier() error: ${err?.message}`,
      });
      return [false, err];
    }
  };
}

const preferenceService = new PreferenceService();
export { preferenceService };
