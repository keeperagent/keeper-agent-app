import { uid } from "uid";
import { IFlowProfile, IHandoffSession } from "@/electron/type";
import {
  ISimulator,
  removeTempProfile,
  safeCloseSimulator,
} from "@/electron/simulator/util";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { logEveryWhere } from "@/electron/service/util";
import { browserSlotPool } from "@/electron/simulator/browserSlotPool";
import { releaseProfile } from "./profileClaim";

enum HandoffStatus {
  JOB_RUNNING = "JOB_RUNNING", // the profile is done, but job 1 still works on other profiles. Job 2 has to wait
  READY = "READY", // job 1 has ended, job 2 can take the profile
  TAKEN = "TAKEN", // job 2 works on the profile now
}

type IHandoffProfile = {
  status: HandoffStatus;
  flowProfile: IFlowProfile;
  mapSecret?: Map<string, string>; // wallet keys, they are never in a FlowProfile
  simulator?: ISimulator; // its open browser. Taken later than the profile, by the first node that needs it
  closing?: Promise<void>; // its browser is closing
  tempProfileName?: string; // folder of its closed browser, so the next one is still logged in
};

// Keeps profiles, and their open browsers, between two jobs of a pipeline:
export class HandoffSession implements IHandoffSession {
  // the session's own id
  readonly id = `session_${uid(16)}`;
  private mapProfile: Map<number, IHandoffProfile> = new Map();

  handoffFlowProfile = (
    profileId: number,
    flowProfile: IFlowProfile,
    mapSecret: Map<string, string>,
  ): void => {
    this.mapProfile.set(profileId, {
      ...this.mapProfile.get(profileId), // a job without a browser leaves the browser here
      status: HandoffStatus.JOB_RUNNING,
      flowProfile: { ...flowProfile, nodeID: null, edgeID: null },
      mapSecret,
    });
  };

  hasReadyProfile = (): boolean => {
    return [...this.mapProfile.values()].some(
      ({ status }) => status === HandoffStatus.READY,
    );
  };

  // called when a job ends: its handed-off profiles become available to the next job
  commitHandoff = (): void => {
    this.mapProfile.forEach((item) => {
      if (item.status === HandoffStatus.JOB_RUNNING) {
        item.status = HandoffStatus.READY;
      }
    });
  };

  takeFlowProfile = (): IFlowProfile | null => {
    const listReady = [...this.mapProfile.values()].filter(
      ({ status }) => status === HandoffStatus.READY,
    );
    // open browsers first, else they are closed to make place for new ones
    const item = listReady.find(({ simulator }) => simulator) || listReady[0];
    if (!item) {
      return null;
    }
    item.status = HandoffStatus.TAKEN;
    return item.flowProfile;
  };

  takeSecrets = (profileId: number): Map<string, string> | undefined => {
    const item = this.mapProfile.get(profileId);
    const mapSecret = item?.mapSecret;
    delete item?.mapSecret;
    return mapSecret;
  };

  // the browser keeps its slot only while no other profile waits for one
  saveSimulator = (profileId: number, simulator: ISimulator): void => {
    const item = this.mapProfile.get(profileId)!; // handoffFlowProfile() comes first
    item.simulator = simulator;
    if (simulator.slot) {
      browserSlotPool.keepIdle(simulator.slot, () =>
        this.closeSimulator(profileId),
      );
    }
  };

  // the browser goes to the run that takes it, which also closes it
  takeSimulator = async (profileId: number): Promise<ISimulator | null> => {
    const item = this.mapProfile.get(profileId);
    if (item?.simulator?.slot?.isReleased()) {
      await this.closeSimulator(profileId); // it crashed, or the user closed it
    }
    await item?.closing; // the profile folder must be free before it opens again
    return this.removeSimulator(profileId);
  };

  saveClosedBrowserFolder = (profileId: number, profileName: string): void => {
    const item = this.mapProfile.get(profileId);
    if (item) {
      item.tempProfileName = profileName;
    }
  };

  // the caller opens a browser in this folder, and deletes it when that browser closes
  takeClosedBrowserFolder = (profileId: number): string | undefined => {
    const item = this.mapProfile.get(profileId);
    const tempProfileName = item?.tempProfileName;
    delete item?.tempProfileName;
    return tempProfileName;
  };

  private removeSimulator = (profileId: number): ISimulator | null => {
    const item = this.mapProfile.get(profileId);
    const simulator = item?.simulator || null;
    delete item?.simulator;
    if (simulator?.slot) {
      browserSlotPool.takeBack(simulator.slot);
    }
    return simulator;
  };

  // closes the browser but keeps its folder, so the profile does not lose its logins
  private closeSimulator = async (profileId: number): Promise<void> => {
    const item = this.mapProfile.get(profileId);
    const simulator = this.removeSimulator(profileId);
    if (!item || !simulator) {
      return;
    }
    item.tempProfileName = simulator.tempProfileName;
    item.closing = safeCloseSimulator({
      ...simulator,
      tempProfileName: undefined,
    });
    await item.closing;
  };

  // the pipeline ended: closes the browsers that nobody took, and counts the round of the profiles
  destroy = async (): Promise<void> => {
    for (const [profileId, item] of this.mapProfile.entries()) {
      await this.closeSimulator(profileId);
      await item.closing;
      if (item.tempProfileName) {
        await removeTempProfile(item.tempProfileName);
      }
    }

    for (const [profileId, item] of this.mapProfile.entries()) {
      if (item.status !== HandoffStatus.TAKEN) {
        await this.finishProfile(profileId, item.flowProfile); // the job that took a profile finishes it itself
      }
    }
    this.mapProfile.clear();
  };

  private finishProfile = async (
    profileId: number,
    { profile }: IFlowProfile,
  ): Promise<void> => {
    try {
      if (profile?.id && profile?.campaignId) {
        await campaignProfileDB.updateCampaignProfile({
          id: profile.id,
          campaignId: profile.campaignId,
          isRunning: false,
          round: (profile.round || 0) + 1,
        });
      }
    } catch (err: any) {
      logEveryWhere({
        message: `HandoffSession.destroy(): failed to increment round for profile ${profileId}: ${err?.message}`,
      });
    } finally {
      releaseProfile(profileId, this.id);
    }
  };
}
