import { CSSProperties } from "react";

type Translate = (key: string) => string;

export const getOptionStyle = (isSelected: boolean): CSSProperties => {
  if (!isSelected) {
    return { fontSize: "1.1rem" };
  }

  return {
    fontSize: "1.1rem",
    borderColor:
      "color-mix(in srgb, var(--ant-color-primary) 70%, transparent)",
    backgroundColor:
      "color-mix(in srgb, var(--ant-color-primary) 14%, transparent)",
  };
};

// Example: "1 thread · 3 rounds"
export const getRoundText = (
  numberOfThread: number,
  numberOfRound: number,
  translate: Translate,
) => {
  const threadText =
    numberOfThread === 1
      ? translate("campaign.threadUnit")
      : translate("campaign.threadsUnit");
  const roundText =
    numberOfRound === 1
      ? translate("campaign.roundUnit")
      : translate("campaign.roundsUnit");

  return `${numberOfThread} ${threadText} · ${numberOfRound} ${roundText}`;
};

/**
 * One name, and how many more there are.
 * Example: "Jupiter swap +2"
 * After a search the list has only the results, so a selected item can be missing.
 */
export const getSelectedName = (
  listSelectedId: number[],
  listItem: { id?: number; name?: string }[],
) => {
  const selectedItem = listItem?.find((item) =>
    listSelectedId?.includes(item?.id || 0),
  );
  if (!selectedItem?.name) {
    return "";
  }

  const totalOther = listSelectedId.length - 1;
  return totalOther > 0
    ? `${selectedItem.name} +${totalOther}`
    : selectedItem.name;
};
