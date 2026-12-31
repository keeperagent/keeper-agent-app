import type { BrowserContext, Page } from "playwright-core";
import { getNewThreadManager } from "@/electron/inject";
import { MESSAGE } from "@/electron/constant";
import { sendToRenderer } from "@/electron/main";
import { IFlowProfile } from "@/electron/type";
import { RunResources } from "@/electron/simulator/workflow/runResources";

const OPENED_PROFILES_ID = "opened_profiles";

// Browsers the user opens by hand from the profile list of a campaign. They belong to no run
class OpenedProfiles {
  private threadManager = getNewThreadManager(
    OPENED_PROFILES_ID,
    new RunResources(),
    true,
  );
  // campaignId -> profileId -> what the browser was opened with
  private mapOpenProfile: Map<number, Map<number, IFlowProfile>> = new Map();

  open = async (flowProfile: IFlowProfile): Promise<Error | null> => {
    const { threadID } = flowProfile;
    if (this.isOpen(flowProfile)) {
      return null;
    }

    this.setOpen(flowProfile, true); // before the browser is ready, so a second click opens nothing
    const [, err] = await this.threadManager.getOrCreateThread({
      flowProfile,
      openBrowser: true,
    });
    if (err) {
      this.setOpen(flowProfile, false);
      return err;
    }

    const simulator = this.threadManager.getThread(threadID)?.simulator;
    if (simulator?.browser) {
      this.watchBrowser(flowProfile, simulator.browser);
    }
    if (!simulator?.browser || simulator.slot?.isReleased()) {
      await this.close(flowProfile); // it was closed before we could watch it
    }
    return null;
  };

  close = async (flowProfile: IFlowProfile): Promise<void> => {
    await this.threadManager.stopThread(flowProfile.threadID);
    this.setOpen(flowProfile, false);
  };

  // only the browsers of this campaign, the ones of other campaigns stay open
  closeAll = async (campaignId: number): Promise<void> => {
    const mapProfile = this.mapOpenProfile.get(campaignId) || new Map();
    await Promise.all([...mapProfile.values()].map(this.close));
  };

  getMapOpenProfileId = (
    campaignId: number,
  ): { [profileId: number]: boolean } => {
    const mapOpenProfileId: { [profileId: number]: boolean } = {};
    this.mapOpenProfile.get(campaignId)?.forEach((_flowProfile, profileId) => {
      mapOpenProfileId[profileId] = true;
    });
    return mapOpenProfileId;
  };

  // the user can also close the browser without our "Close" button
  private watchBrowser = (
    flowProfile: IFlowProfile,
    browser: BrowserContext,
  ) => {
    const onClosed = () => {
      const thread = this.threadManager.getThread(flowProfile.threadID);
      if (thread?.simulator?.browser === browser) {
        this.close(flowProfile);
      }
    };
    // on a Mac, Chrome keeps running without a window after its last tab is closed
    const watchPage = (page: Page) => {
      page.once("close", () => {
        if (browser.pages().length === 0) {
          onClosed();
        }
      });
    };

    browser.once("close", onClosed);
    browser.on("page", watchPage);
    browser.pages().forEach(watchPage);
  };

  private isOpen = (flowProfile: IFlowProfile): boolean => {
    const campaignId = flowProfile?.campaignConfig?.campaignId || 0;
    const profileId = flowProfile?.profile?.id || 0;
    return Boolean(this.getMapOpenProfileId(campaignId)[profileId]);
  };

  private setOpen = (flowProfile: IFlowProfile, isOpen: boolean) => {
    const profileId = flowProfile?.profile?.id;
    if (!profileId) {
      return;
    }

    const campaignId = flowProfile?.campaignConfig?.campaignId || 0;
    const mapProfile = this.mapOpenProfile.get(campaignId) || new Map();
    if (isOpen) {
      mapProfile.set(profileId, flowProfile);
    } else {
      mapProfile.delete(profileId);
    }
    this.mapOpenProfile.set(campaignId, mapProfile);
    this.sendToUI(campaignId);
  };

  // same message as the answer to WORKFLOW_SYNC_DATA_TO_UI, for the campaign page (workflowId 0)
  private sendToUI = (campaignId: number) => {
    sendToRenderer(MESSAGE.WORKFLOW_SYNC_DATA_TO_UI_RES, {
      workflowId: 0,
      campaignId,
      data: null,
      mapOpenProfileId: this.getMapOpenProfileId(campaignId),
    });
  };
}

let openedProfiles: OpenedProfiles | null = null;
export const getOpenedProfiles = (): OpenedProfiles => {
  if (!openedProfiles) {
    openedProfiles = new OpenedProfiles();
  }
  return openedProfiles;
};
