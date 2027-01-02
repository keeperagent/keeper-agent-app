import Big from "big.js";
import { IWallet } from "@/electron/type";
import { cleanText } from "./transferPlan";

export type ILaunchWallet = {
  wallet: IWallet;
  address: string;
  name?: string;
  sol: Big;
};

export type ILaunchText = {
  tokenName: string;
  symbol: string;
  imageUrl: string;
  description: string;
  twitter: string;
  telegram: string;
  website: string;
  buyAmountSol: number;
  enableCashback?: boolean;
};

// in SOL
const LAUNCH_COST = 0.006;
const MAX_VALUE_LENGTH = 300;

// example: unitLimit "300000" and unitPrice "100000" cost 0.00003 SOL
export const getNeededSol = (
  buyAmountSol: number,
  unitLimit: string,
  unitPrice: string,
): Big => {
  const priorityFee = new Big(Number(unitLimit) || 0)
    .times(Number(unitPrice) || 0)
    .div(1e15);
  return new Big(buyAmountSol || 0)
    .plus(LAUNCH_COST)
    .plus(priorityFee)
    .round(6, Big.roundUp);
};

// the first wallet that can pay, the others are not used
export const chooseLaunchWallet = (
  listWallet: ILaunchWallet[],
  neededSol: Big,
): ILaunchWallet => {
  const launchWallet = listWallet.find(({ sol }) => sol.gte(neededSol));
  if (launchWallet) {
    return launchWallet;
  }
  const richest = listWallet.reduce((best, item) =>
    item.sol.gt(best.sol) ? item : best,
  );
  throw new Error(
    `Not enough SOL: the launch needs ${neededSol.toFixed()} SOL in one wallet, but the most a selected wallet has is ${formatSol(richest.sol)} SOL (${richest.address}). Nothing was sent.`,
  );
};

const formatSol = (sol: Big): string => sol.round(4, Big.roundDown).toFixed();

// one line of code text, so the value can't change the look of the card
const getCodeText = (text: string): string => {
  const line = text.replace(/[`\s]+/g, " ").trim();
  return line.length > MAX_VALUE_LENGTH
    ? `\`${line.slice(0, MAX_VALUE_LENGTH)}…\``
    : `\`${line}\``;
};

export const createLaunchText = (
  launch: ILaunchText,
  launchWallet: ILaunchWallet,
): string => {
  const { address, name, sol } = launchWallet;
  const walletText = [
    cleanText(name),
    `\`${address}\``,
    `${formatSol(sol)} SOL`,
  ]
    .filter(Boolean)
    .join(" · ");
  const listField = [
    { label: "Symbol", value: launch.symbol },
    { label: "Description", value: launch.description },
    { label: "Image", value: launch.imageUrl },
    { label: "Twitter", value: launch.twitter },
    { label: "Telegram", value: launch.telegram },
    { label: "Website", value: launch.website },
  ].filter(({ value }) => Boolean(value?.trim()));

  return [
    `**Launch token** ${getCodeText(launch.tokenName)}`,
    `**Wallet** ${walletText}`,
    `**First buy** ${launch.buyAmountSol > 0 ? `${new Big(launch.buyAmountSol).toFixed()} SOL` : "none"}`,
    ...listField.map(
      ({ label, value }) => `**${label}** ${getCodeText(value)}`,
    ),
    ...(launch.enableCashback ? ["**Cashback** on"] : []),
  ].join("\n\n");
};
