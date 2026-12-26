import { TelegramSniper } from "./telegramSniper";
import { logEveryWhere } from "@/electron/service/util";
import { TELEGRAM_SNIPER_MODE } from "@/electron/constant";
import { runOutsideNode } from "@/electron/simulator/nodeContext";
import { RunResources } from "@/electron/simulator/workflow/runResources";

class TelegramSniperManager {
  private mapSniper: Map<string, TelegramSniper> = new Map();

  constructor(private resources: RunResources) {}

  getTelegramSniper = (
    botToken: string,
    chatId: string,
    profileMode: TELEGRAM_SNIPER_MODE,
  ): TelegramSniper => {
    this.resources.assertOpen();
    const sniperKey = `${botToken}_${chatId}_${profileMode}`;
    let sniper = this.mapSniper.get(sniperKey);
    if (!sniper) {
      logEveryWhere({
        message: `Creating Telegram sniper for chat: ${chatId}`,
      });
      sniper = new TelegramSniper(botToken, chatId, profileMode);
      this.mapSniper.set(sniperKey, sniper);
      this.resources.add(sniper.stop);
    }
    if (!sniper.isRunning) {
      runOutsideNode(sniper.start);
    }
    return sniper;
  };

  clearOldestMessage = async (): Promise<void> => {
    for (const sniper of this.mapSniper.values()) {
      await sniper.clearOldestMessage();
    }
  };
}

export { TelegramSniperManager };
export { TelegramSniper } from "./telegramSniper";
export type { ISnipeTelegramResult } from "./telegramSniper";
