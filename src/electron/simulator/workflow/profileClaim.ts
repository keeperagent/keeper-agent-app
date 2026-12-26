// Which run works on which campaign profile. Two runs can never take the same one.
const mapProfileOwner = new Map<number, string>(); // profileId -> id of the run or handoff session

// there is no await between the check and the set, so two threads cannot take the same profile
export const claimProfile = (profileId: number, ownerId: string): boolean => {
  if (mapProfileOwner.has(profileId)) {
    return false;
  }
  mapProfileOwner.set(profileId, ownerId);
  return true;
};

export const isProfileClaimedBy = (
  profileId: number,
  ownerId: string,
): boolean => {
  return mapProfileOwner.get(profileId) === ownerId;
};

export const releaseProfile = (profileId: number, ownerId: string): void => {
  if (isProfileClaimedBy(profileId, ownerId)) {
    mapProfileOwner.delete(profileId);
  }
};

// gives the profile to another owner. It is never free in between
export const moveProfile = (
  profileId: number,
  fromOwnerId: string,
  toOwnerId: string,
): boolean => {
  if (!isProfileClaimedBy(profileId, fromOwnerId)) {
    return false;
  }
  mapProfileOwner.set(profileId, toOwnerId);
  return true;
};

export const getClaimedProfileIds = (ownerId?: string): number[] => {
  return [...mapProfileOwner.entries()]
    .filter(([, owner]) => !ownerId || owner === ownerId)
    .map(([profileId]) => profileId);
};
