import _ from "lodash";

export enum ABI_ITEM {
  READ = "read",
  WRITE = "write",
  EVENT = "event",
}

export type IAbiParameter = {
  name?: string;
  type: string;
};

type IAbiItem = {
  type: string;
  name?: string;
  stateMutability?: string;
  constant?: boolean;
  payable?: boolean;
  inputs?: IAbiParameter[];
  outputs?: IAbiParameter[];
};

const LIST_READ_STATE = ["view", "pure"];

export const parseAbi = (text?: string): IAbiItem[] | null => {
  try {
    const abi = JSON.parse(text || "[]");
    return Array.isArray(abi) ? abi : null;
  } catch {
    return null;
  }
};

const isReadMethod = (item: IAbiItem) =>
  LIST_READ_STATE.includes(item?.stateMutability || "") ||
  Boolean(item?.constant);

const isItemOfType = (item: IAbiItem, itemType: ABI_ITEM) => {
  if (itemType === ABI_ITEM.EVENT) {
    return item?.type === "event";
  }
  if (item?.type !== "function") {
    return false;
  }
  return isReadMethod(item) === (itemType === ABI_ITEM.READ);
};

export const getListItemName = (
  abi: IAbiItem[] | null,
  itemType: ABI_ITEM,
): string[] => {
  const listName = (abi || [])
    .filter((item) => isItemOfType(item, itemType) && item?.name)
    .map((item) => item.name || "");
  return _.uniq(listName);
};

export const findItem = (
  abi: IAbiItem[] | null,
  itemType: ABI_ITEM,
  name?: string,
) => {
  const type = itemType === ABI_ITEM.EVENT ? "event" : "function";
  return abi?.find((item) => item?.type === type && item?.name === name);
};

export const isPayable = (item?: IAbiItem) =>
  item?.stateMutability === "payable" || Boolean(item?.payable);

export const getListResult = (
  item: IAbiItem | undefined,
  itemType: ABI_ITEM,
): IAbiParameter[] => {
  if (itemType === ABI_ITEM.EVENT) {
    return item?.inputs || [];
  }
  if (itemType === ABI_ITEM.READ) {
    return item?.outputs || [];
  }
  return [];
};

export const cleanListVariable = (listVariable?: string[]): string[] => {
  const listName = Array.from(listVariable || [], (name) => name || "");
  return _.dropRightWhile(listName, (name) => !name);
};

export const cleanListInput = (listInput?: string[]): string[] =>
  Array.from(listInput || [], (input) => input || "");
