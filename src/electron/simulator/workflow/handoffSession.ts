import { IFlowProfile, IHandoffSession } from "@/electron/type";
import { ISimulator, safeCloseSimulator } from "@/electron/simulator/util";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { logEveryWhere } from "@/electron/service/util";

export class HandoffSession implements IHandoffSession {
  // profiles waiting for a job to pick up (handed off by an earlier job)
  flowProfiles: Map<number, IFlowProfile> = new Map();
  // profiles handed off by the job that is running right now. They stay here until that job ends (commitHandoff), so the job cannot pick up its own finished profiles again.
  private pendingHandoffProfiles: Map<number, IFlowProfile> = new Map();
  browsers: Map<number, any> = new Map();
  simulators: Map<number, ISimulator> = new Map();

  handoffFlowProfile = (profileId: number, flowProfile: IFlowProfile): void => {
    this.pendingHandoffProfiles.set(profileId, {
      ...flowProfile,
      nodeID: null,
      edgeID: null,
    });
  };

  // called when a job ends: its handed-off profiles become available to the next job
  commitHandoff = (): void => {
    this.pendingHandoffProfiles.forEach((flowProfile, profileId) => {
      this.flowProfiles.set(profileId, flowProfile);
    });
    this.pendingHandoffProfiles.clear();
  };

  getPendingHandoffProfileIds = (): number[] => {
    return Array.from(this.pendingHandoffProfiles.keys());
  };

  saveSimulator = (profileId: number, simulator: ISimulator): void => {
    this.simulators.set(profileId, simulator);
  };

  getSimulator = (profileId: number): ISimulator | null => {
    return this.simulators.get(profileId) || null;
  };

  destroy = async (): Promise<void> => {
    for (const [, simulator] of this.simulators.entries()) {
      await safeCloseSimulator(simulator);
    }
    this.simulators.clear();
    this.browsers.clear();

    // increment round for all surviving profiles (a job may have been cut short before commitHandoff)
    this.commitHandoff();
    for (const [profileId, flowProfile] of this.flowProfiles.entries()) {
      try {
        const profile = flowProfile.profile;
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
      }
    }
    this.flowProfiles.clear();
  };
}
