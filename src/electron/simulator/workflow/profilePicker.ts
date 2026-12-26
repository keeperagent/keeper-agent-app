import AsyncLock from "async-lock";
import {
  ICampaign,
  ICampaignProfile,
  IFlowProfile,
  IHandoffSession,
} from "@/electron/type";
import { PROFILE_TYPE } from "@/electron/constant";
import { campaignProfileDB } from "@/electron/database/campaignProfile";
import { decryptCampaignProfile } from "@/electron/service/campaignProfile";
import { waitWithSignal } from "@/electron/simulator/nodeContext";
import {
  claimProfile,
  getClaimedProfileIds,
  isProfileClaimedBy,
  moveProfile,
  releaseProfile,
} from "./profileClaim";
import { Executor } from "./executor";
import { Monitor } from "./monitor";

const PICK_LOCK = "PICK_LOCK";

/**
 * Says which profile a thread runs next. There are 3 places to take a profile from:
 *   takeFromSession     the previous step of the pipeline handed it over
 *   takeFromCampaign    the campaign
 *   takeTestProfile     a run without a campaign makes its own profiles
 * Threads take one after another (lock), so two threads never get the same profile.
 */
export class ProfilePicker {
  private runId: string;
  private executor: Executor;
  private monitor: Monitor;
  private stopSignal: AbortSignal;
  private lock = new AsyncLock();
  private listTestProfile: IFlowProfile[] = [];
  private currentRound: number | null = null; // null until the first profile is taken

  constructor(
    runId: string,
    executor: Executor,
    monitor: Monitor,
    stopSignal: AbortSignal,
  ) {
    this.runId = runId;
    this.executor = executor;
    this.monitor = monitor;
    this.stopSignal = stopSignal;
  }

  takeFromSession = async (
    session: IHandoffSession,
  ): Promise<IFlowProfile | null> => {
    return this.lock.acquire(PICK_LOCK, async () => {
      const flowProfile = session.takeFlowProfile();
      const profile = flowProfile?.profile;
      if (!flowProfile || !profile?.id) {
        return null;
      }

      moveProfile(profile.id, session.id, this.runId);
      if (!(await this.markAsRunning(profile))) {
        return null;
      }
      return { ...flowProfile, profile: { ...profile, isRunning: true } };
    });
  };

  takeFromCampaign = async (
    campaign: ICampaign,
    encryptKey?: string,
  ): Promise<ICampaignProfile | null> => {
    return this.lock.acquire(PICK_LOCK, async () => {
      const profile = await this.claimNextProfile(campaign);
      if (!profile || !(await this.markAsRunning(profile))) {
        return null;
      }

      await this.enterRound(
        profile.round || 0,
        campaign.sleepBetweenRound || 0,
      );
      const runningProfile = { ...profile, isRunning: true };
      return encryptKey
        ? decryptCampaignProfile(runningProfile, encryptKey)
        : runningProfile;
    });
  };

  setTestProfiles = (listTestProfile: IFlowProfile[]) => {
    this.listTestProfile = listTestProfile;
  };

  takeTestProfile = async (
    numberOfRound: number,
  ): Promise<IFlowProfile | null> => {
    return this.lock.acquire(PICK_LOCK, async () => {
      const testProfile = this.listTestProfile.find(
        ({ profile }) =>
          (profile?.round || 0) < numberOfRound && !profile?.isRunning,
      );
      if (!testProfile) {
        return null;
      }

      const profile = { ...testProfile.profile, isRunning: true };
      this.updateTestProfile(profile);
      await this.enterRound(profile.round || 0, 0);
      return { ...testProfile, profile };
    });
  };

  // same as updateCampaignProfile() of the database, for a run without a campaign
  updateTestProfile = (profile: ICampaignProfile) => {
    this.listTestProfile = this.listTestProfile.map((testProfile) =>
      testProfile.profile?.id === profile.id
        ? { ...testProfile, profile: { ...testProfile.profile, ...profile } }
        : testProfile,
    );
  };

  // [all profiles, profiles that still have rounds to run]
  getTestProfileStatus = (numberOfRound: number): [number, number] => {
    const listUnfinished = this.listTestProfile.filter(
      ({ profile }) => (profile?.round || 0) < numberOfRound,
    );
    return [this.listTestProfile.length, listUnfinished.length];
  };

  // the next profile of the campaign that no run works on. It belongs to this run from here on
  private claimNextProfile = async (
    campaign: ICampaign,
  ): Promise<ICampaignProfile | null> => {
    while (true) {
      const [result, err] = await campaignProfileDB.getListCampaignProfile({
        page: 1,
        pageSize: 1,
        isActive: true,
        campaignId: campaign.id,
        numberOfRound: campaign.numberOfRound || 1,
        listId:
          campaign.profileType === PROFILE_TYPE.CUSTOM_SELECT
            ? campaign.listCampaignProfileId || []
            : [],
        excludeIds: getClaimedProfileIds(),
        sortField: {
          field: campaign.sortField || "",
          order: campaign.sortOrder || "",
        },
      });
      // not the same as "no profile left": then the run would end as completed
      if (err) {
        throw err;
      }

      const profile = result?.data?.[0];
      if (!profile?.id) {
        return null;
      }
      if (claimProfile(profile.id, this.runId)) {
        return profile;
      }
      // another run took it while the query was running: look for the next one
    }
  };

  // Returns false when the run was stopped meanwhile. Stop may have given the profile back
  // before it was marked here, so it is given back again
  private markAsRunning = async (
    profile: ICampaignProfile,
  ): Promise<boolean> => {
    const profileId = profile.id || 0;
    const { campaignId } = profile;
    await campaignProfileDB.updateCampaignProfile({
      id: profileId,
      campaignId,
      isRunning: true,
    });
    if (!this.stopSignal.aborted) {
      return true;
    }

    const isTakenByOtherRun =
      getClaimedProfileIds().includes(profileId) &&
      !isProfileClaimedBy(profileId, this.runId);
    if (!isTakenByOtherRun) {
      await campaignProfileDB.updateCampaignProfile({
        id: profileId,
        campaignId,
        isRunning: false,
      });
      releaseProfile(profileId, this.runId);
    }
    return false;
  };

  /**
   * Called with the round of every profile that is taken. The run pauses when a new round starts.
   * Example: "sleep between rounds" is 1 hour
   *   first profile, round 0     no pause. Also not when the user stopped in round 2 and starts again
   *   more profiles, round 0     same round, no pause
   *   first profile of round 1   new round: 1 hour pause, then this profile runs
   */
  private enterRound = async (round: number, sleepSeconds: number) => {
    const previousRound = this.currentRound;
    if (previousRound !== null && round <= previousRound) {
      return;
    }
    this.currentRound = round;
    this.monitor.setCurrentRound(round);
    if (previousRound === null) {
      return;
    }

    await this.executor.contractSniperManager.clearOldestEvent();
    await this.executor.telegramSniperManager.clearOldestMessage();
    if (sleepSeconds > 0 && !this.stopSignal.aborted) {
      this.monitor.setIsSleeping(true);
      await waitWithSignal(sleepSeconds * 1000, this.stopSignal).catch(
        () => {}, // stopped: the pause ends at once
      );
      this.monitor.setIsSleeping(false);
    }
  };
}
