import { MESSAGE } from "@/electron/constant";
import { setupDB } from "@/electron/database/setup";
import { preferenceService } from "@/electron/service/preference";
import { onIpc } from "./helpers";

// the welcome page: which setup steps are done
export const setupController = () => {
  onIpc(
    MESSAGE.GET_SETUP_STATUS,
    MESSAGE.GET_SETUP_STATUS_RES,
    async (event, _payload) => {
      const [data, err] = await setupDB.getSetupStatus();
      event.reply(MESSAGE.GET_SETUP_STATUS_RES, { data, error: err?.message });
    },
  );

  onIpc(
    MESSAGE.FINISH_SETUP,
    MESSAGE.FINISH_SETUP_RES,
    async (event, _payload) => {
      const [, err] = await preferenceService.finishSetup();
      event.reply(MESSAGE.FINISH_SETUP_RES, { error: err?.message });
    },
  );
};
