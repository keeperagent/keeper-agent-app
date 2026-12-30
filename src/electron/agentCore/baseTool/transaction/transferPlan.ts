import Big from "big.js";
import _ from "lodash";
import { formatAmount } from "./walletRun";

export enum TransferAmountType {
  TOTAL = "TOTAL",
  PER_WALLET = "PER_WALLET",
  ALL = "ALL",
  RANDOM_PER_WALLET = "RANDOM_PER_WALLET",
}

export type ITransferWallet = {
  address: string;
  name?: string;
  isOutside?: boolean; // not a wallet of this campaign
};

export type ITransferItem = {
  from: ITransferWallet;
  to: ITransferWallet;
  amount: string; // example: "0.25"
};

export type ITransferPlan = {
  listItem: ITransferItem[];
  noFeeCount: number; // left out, they have the token but no SOL for the fee
};

export type ITransferBalance = {
  token: Big; // same as sol when SOL is sent
  sol: Big;
};

type IPlanInput = {
  amountType: TransferAmountType;
  amount: number;
  minAmount: number;
  maxAmount: number;
  listFrom: ITransferWallet[];
  listTo: ITransferWallet[];
  isNative: boolean;
  symbol: string;
  decimals: number;
  mapBalance: Record<string, ITransferBalance>;
  // receivers that never had this token, the sender pays 0.002 SOL to open their account
  setNewAccount: Set<string>;
};

const TRANSFER_FEE = 0.000005; // SOL
const NEW_ACCOUNT_FEE = 0.00204; // SOL
const MIN_WALLET_SOL = 0.00089088; // the network refuses to leave less than this in a wallet
const KEEP_SOL = 0.001; // stays in a wallet that sends SOL, for the next fees
const MAX_WALLET_IN_TEXT = 10;

const NOTHING_SENT = "Nothing was sent.";

const sumBig = (listAmount: Big[]): Big =>
  listAmount.reduce((sum, amount) => sum.plus(amount), new Big(0));

const shortenAddress = (address: string): string =>
  `${address.slice(0, 4)}…${address.slice(-4)}`;

// names come from the user and from the chain, they must not change the look of the card
export const cleanText = (text?: string): string =>
  (text || "")
    .replace(/[^\p{L}\p{N} ._$-]/gu, "")
    .trim()
    .slice(0, 30);

const getWalletText = ({ address, name }: ITransferWallet): string =>
  [cleanText(name), `\`${shortenAddress(address)}\``]
    .filter(Boolean)
    .join(" · ");

const getListText = (listText: string[]): string => {
  const moreCount = listText.length - MAX_WALLET_IN_TEXT;
  return [
    ...listText.slice(0, MAX_WALLET_IN_TEXT),
    ...(moreCount > 0 ? [`and ${moreCount} more`] : []),
  ]
    .map((text) => `- ${text}`)
    .join("\n");
};

/**
 * Decides which wallet sends how much. It throws when a balance is too low, so
 * nothing is sent when the transfer can't be done as asked.
 */
export const createTransferPlan = (input: IPlanInput): ITransferPlan => {
  const { amountType, listFrom, listTo, isNative, symbol } = input;
  const { mapBalance, setNewAccount } = input;

  const roundDown = (amount: Big): Big =>
    amount.round(input.decimals, Big.roundDown);
  const getAmountText = (amount: Big): string =>
    `${roundDown(amount).toFixed()} ${symbol}`;
  const getBalance = ({ address }: ITransferWallet) => mapBalance[address];

  const getAskedAmount = (): Big => {
    const amount = roundDown(new Big(input.amount || 0));
    if (amount.lte(0)) {
      throw new Error(`The amount must be more than 0. ${NOTHING_SENT}`);
    }
    return amount;
  };

  // how much the wallet can send after the fees
  const getSendable = (wallet: ITransferWallet, transferCount = 1): Big => {
    const { token, sol } = getBalance(wallet);
    if (!isNative) {
      return token;
    }
    const sendable = sol.minus(KEEP_SOL).minus(TRANSFER_FEE * transferCount);
    return sendable.gt(0) ? roundDown(sendable) : new Big(0);
  };

  const canPayFee = (
    wallet: ITransferWallet,
    transferCount = 1,
    newAccountCount = 0,
  ): boolean =>
    isNative ||
    getBalance(wallet).sol.gte(
      new Big(MIN_WALLET_SOL)
        .plus(new Big(TRANSFER_FEE).times(transferCount))
        .plus(new Big(NEW_ACCOUNT_FEE).times(newAccountCount)),
    );

  const getSplitAmount = (total: Big): Big[] => {
    const listWeight = listTo.map(() => _.random(0.2, 1, true));
    const weightSum = _.sum(listWeight);
    const listAmount = listWeight.map((weight) =>
      roundDown(total.times(weight).div(weightSum)),
    );
    // the last wallet gets what the rounding left over
    const rest = total.minus(sumBig(listAmount));
    listAmount[listAmount.length - 1] = _.last(listAmount)!.plus(rest);
    return listAmount;
  };

  const getRandomAmount = (): Big[] => {
    const { minAmount, maxAmount } = input;
    if (!maxAmount || maxAmount <= 0) {
      throw new Error(`The max amount must be more than 0. ${NOTHING_SENT}`);
    }
    const minValue = Math.min(minAmount || 0, maxAmount);
    return listTo.map(() =>
      roundDown(new Big(_.random(minValue, maxAmount, true))),
    );
  };

  const planFromOne = (from: ITransferWallet): ITransferItem[] => {
    const sendable = getSendable(from, listTo.length);
    let listAmount: Big[] = [];
    if (amountType === TransferAmountType.ALL) {
      if (listTo.length > 1) {
        throw new Error(
          `Sending everything needs one receiver, not ${listTo.length}. ${NOTHING_SENT}`,
        );
      }
      listAmount = [sendable];
    } else if (amountType === TransferAmountType.RANDOM_PER_WALLET) {
      listAmount = getRandomAmount();
    } else if (amountType === TransferAmountType.TOTAL && listTo.length > 1) {
      listAmount = getSplitAmount(getAskedAmount());
    } else {
      const askedAmount = getAskedAmount();
      listAmount = listTo.map(() => askedAmount);
    }

    const total = sumBig(listAmount);
    const walletText = getWalletText(from);
    if (sendable.lte(0) || total.gt(sendable)) {
      throw new Error(
        `Balance too low: ${walletText} can send ${getAmountText(sendable)}${isNative ? " after the fees" : ""}${total.gt(0) ? `, but this needs ${getAmountText(total)}` : ""}. ${NOTHING_SENT}`,
      );
    }
    if (listAmount.some((amount) => amount.lte(0))) {
      throw new Error(
        `The amount for one wallet is too small. ${NOTHING_SENT}`,
      );
    }
    const newAccountCount = listTo.filter(({ address }) =>
      setNewAccount.has(address),
    ).length;
    if (!canPayFee(from, listTo.length, newAccountCount)) {
      throw new Error(
        `${walletText} does not have enough SOL for the fees. ${NOTHING_SENT}`,
      );
    }
    return listTo.map((to, index) => ({
      from,
      to,
      amount: listAmount[index].toFixed(),
    }));
  };

  const planToOne = (to: ITransferWallet): ITransferPlan => {
    if (amountType === TransferAmountType.RANDOM_PER_WALLET) {
      throw new Error(
        `Random amounts only work from one wallet to the selected wallets. ${NOTHING_SENT}`,
      );
    }
    const listWithToken = listFrom.filter((from) => getSendable(from).gt(0));
    const listReady = listWithToken.filter((from) => canPayFee(from));
    const noFeeCount = listWithToken.length - listReady.length;
    const noFeeText = noFeeCount
      ? ` ${noFeeCount} more have ${symbol}, but no SOL for the fee.`
      : "";
    let listItem: ITransferItem[] = [];

    if (amountType === TransferAmountType.PER_WALLET) {
      const amount = getAskedAmount();
      const listLow = listFrom.filter(
        (from) => getSendable(from).lt(amount) || !canPayFee(from),
      );
      if (listLow.length > 0) {
        const lowText = listLow.slice(0, 5).map(getWalletText).join(", ");
        throw new Error(
          `${listLow.length} of ${listFrom.length} wallets do not have ${getAmountText(amount)} and SOL for the fee: ${lowText}${listLow.length > 5 ? "…" : ""}. ${NOTHING_SENT}`,
        );
      }
      listItem = listFrom.map((from) => ({
        from,
        to,
        amount: amount.toFixed(),
      }));
    } else if (amountType === TransferAmountType.ALL) {
      listItem = listReady.map((from) => ({
        from,
        to,
        amount: getSendable(from).toFixed(),
      }));
      if (listItem.length === 0) {
        throw new Error(
          `No selected wallet can send ${symbol}.${noFeeText} ${NOTHING_SENT}`,
        );
      }
    } else {
      // the biggest balance first, so as few wallets as possible pay
      const total = getAskedAmount();
      const listSorted = [...listReady].sort((first, second) =>
        getSendable(second).cmp(getSendable(first)),
      );
      let rest = total;
      listSorted.forEach((from) => {
        if (rest.lte(0)) {
          return;
        }
        const sendable = getSendable(from);
        const amount = sendable.lt(rest) ? sendable : rest;
        rest = rest.minus(amount);
        listItem.push({ from, to, amount: amount.toFixed() });
      });
      if (rest.gt(0)) {
        throw new Error(
          `Balance too low: the selected wallets can send ${getAmountText(total.minus(rest))} together, but this needs ${getAmountText(total)}.${noFeeText} ${NOTHING_SENT}`,
        );
      }
    }

    // the first sender opens the account of the receiver, so it needs the most SOL
    if (setNewAccount.has(to.address)) {
      const payer = listItem.find(({ from }) => canPayFee(from, 1, 1));
      if (!payer) {
        throw new Error(
          `The receiver never had ${symbol}. One sender needs about ${NEW_ACCOUNT_FEE + 0.001} SOL to open the account for it. ${NOTHING_SENT}`,
        );
      }
      listItem = [payer, ...listItem.filter((item) => item !== payer)];
    }
    return {
      listItem,
      noFeeCount: amountType === TransferAmountType.ALL ? noFeeCount : 0,
    };
  };

  return listFrom.length === 1
    ? { listItem: planFromOne(listFrom[0]), noFeeCount: 0 }
    : planToOne(listTo[0]);
};

export const getTotalAmount = (listItem: ITransferItem[]): string =>
  sumBig(listItem.map(({ amount }) => new Big(amount))).toFixed();

const getReceiverText = (to: ITransferWallet): string => {
  const place = to.isOutside ? "not in this campaign" : cleanText(to.name);
  return [`\`${to.address}\``, place].filter(Boolean).join(" · ");
};

/**
 * The text of the approval card. It is made from the plan that is sent, not by the AI.
 */
export const createTransferText = (
  { listItem, noFeeCount }: ITransferPlan,
  symbol: string,
  mintAddress?: string, // empty for SOL
): string => {
  const listFrom = _.uniqBy(listItem, "from.address");
  const listTo = _.uniqBy(listItem, "to.address");
  const getItemAmount = ({ amount }: ITransferItem) => `${amount} ${symbol}`;

  const fromText =
    listFrom.length === 1
      ? getListText([getWalletText(listFrom[0].from)])
      : getListText(
          listItem.map(
            (item) => `${getWalletText(item.from)} · ${getItemAmount(item)}`,
          ),
        );
  const toText =
    listTo.length === 1
      ? getListText([getReceiverText(listTo[0].to)])
      : getListText(
          listItem.map(
            (item) => `${getWalletText(item.to)} · ${getItemAmount(item)}`,
          ),
        );
  const getTitle = (title: string, count: number) =>
    count === 1 ? `**${title}**` : `**${title} ${count} wallets**`;

  return [
    `**Transfer ${getTotalAmount(listItem)} ${symbol} in total**`,
    getTitle("From", listFrom.length),
    fromText,
    getTitle("To", listTo.length),
    toText,
    ...(mintAddress ? [`**Token** \`${mintAddress}\``] : []),
    ...(noFeeCount > 0 ? [`${noFeeCount} left out: no SOL for the fee.`] : []),
  ].join("\n\n");
};

// example: "0.1 SOL"
export const getItemNote = (item: ITransferItem, symbol: string): string =>
  `${formatAmount(Number(item.amount))} ${symbol}`;
