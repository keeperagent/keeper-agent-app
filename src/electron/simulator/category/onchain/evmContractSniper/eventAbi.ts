import { ethers } from "ethers";

// "event Name(type indexed name, ...)" with the types of the blockchain
export const buildEventAbi = (
  contractAbi: any[],
  eventName?: string,
): string | null => {
  const eventDetail = contractAbi?.find(
    (item: any) => item?.type === "event" && item?.name === eventName,
  );
  if (!eventDetail) {
    return null;
  }
  return ethers.utils.EventFragment.from(eventDetail).format(
    ethers.utils.FormatTypes.full,
  );
};
