import _ from "lodash";
import Big from "big.js";
import { ITokenInfo } from "@/electron/type";
import { tokenInfoDB } from "@/electron/database/tokenInfo";
import { logEveryWhere } from "../util";
import { NATIVE_TOKEN_ADDRESS, formatTokenAddress } from "./config";
import { createNativeToken, createReader, getChainId } from "./reader";
import { getListToken } from "./tokenInfo";
import { IBalanceItem, IBalanceReader } from "./type";

const MAX_REQUEST_AT_ONCE = 4;
const NODE_ERROR = "The node endpoint did not answer. Nothing was sent.";

type IReadListOption = {
  reader: IBalanceReader;
  listItem: IBalanceItem[];
  // after each request, null: this balance could not be read
  onRead: (listItem: IBalanceItem[], listAmount: (bigint | null)[]) => void;
  isStopped?: () => boolean;
};

// reads many balances, a few requests at the same time
export const readListBalance = async (option: IReadListOption) => {
  const { reader, listItem, onRead, isStopped = () => false } = option;
  const listBatch = _.chunk(listItem, reader.batchSize);

  const readNextBatch = async (): Promise<void> => {
    const nextBatch = listBatch.shift();
    if (!nextBatch) {
      return;
    }
    let listAmount: (bigint | null)[] = nextBatch.map(() => null);
    try {
      listAmount = await reader.readBalance(nextBatch);
    } catch (err: any) {
      logEveryWhere({ message: `readListBalance() error: ${err?.message}` });
    }
    if (isStopped()) {
      return;
    }
    onRead(nextBatch, listAmount);
    await readNextBatch();
  };
  await Promise.all(_.times(MAX_REQUEST_AT_ONCE, readNextBatch));
};

type IReadOption = {
  chainKey: string;
  listEndpoint: string[];
  listWalletAddress: string[];
  listTokenAddress: string[]; // NATIVE_TOKEN_ADDRESS for the coin of the chain
  listInfoAddress?: string[]; // only the name and decimals are needed
  onRead?: (listWalletAddress: string[]) => void; // after each request
};

export type IFreshBalance = {
  // undefined: this address is not a token
  getToken: (tokenAddress: string) => ITokenInfo | undefined;
  // example: "0.25", null: the node did not answer
  getAmount: (walletAddress: string, tokenAddress: string) => string | null;
};

/**
 * Reads the balances from the chain right now. The tools that send money use this,
 * never the numbers that the balance panel saved.
 */
export const readFreshBalance = async (
  option: IReadOption,
): Promise<IFreshBalance> => {
  const { chainKey, listEndpoint, listWalletAddress, onRead } = option;
  const reader = createReader(chainKey, listEndpoint);
  const formatList = (listAddress: string[]) =>
    _.uniq(listAddress.map((address) => formatTokenAddress(address, chainKey)));
  const listTokenAddress = formatList(option.listTokenAddress);
  const listInfoAddress = formatList([
    ...option.listTokenAddress,
    ...(option.listInfoAddress || []),
  ]).filter((address) => address !== NATIVE_TOKEN_ADDRESS);

  // a new token can be saved as "not a token" from before it existed, so ask again
  await tokenInfoDB.deleteNotToken();
  const { listToken, isComplete } = await getListToken(
    getChainId(chainKey),
    listInfoAddress,
    reader,
  );
  if (!isComplete) {
    throw new Error(NODE_ERROR);
  }

  const mapToken = _.keyBy(
    [createNativeToken(chainKey), ...listToken],
    "address",
  );
  const listItem: IBalanceItem[] = _.uniq(listWalletAddress).flatMap(
    (walletAddress) =>
      listTokenAddress
        .filter((address) => Boolean(mapToken[address]))
        .map((address) => ({ walletAddress, token: mapToken[address] })),
  );

  const mapAmount = new Map<string, string>();
  await readListBalance({
    reader,
    listItem,
    onRead: (listBatchItem, listAmount) => {
      listBatchItem.forEach(({ walletAddress, token }, index) => {
        const rawAmount = listAmount[index];
        if (typeof rawAmount === "bigint") {
          const amount = new Big(rawAmount.toString()).div(
            new Big(10).pow(token.decimals || 0),
          );
          mapAmount.set(`${walletAddress}:${token.address}`, amount.toFixed());
        }
      });
      onRead?.(_.uniq(listBatchItem.map((item) => item.walletAddress)));
    },
  });
  if (listItem.length > 0 && mapAmount.size === 0) {
    throw new Error(NODE_ERROR);
  }

  return {
    getToken: (tokenAddress) =>
      mapToken[formatTokenAddress(tokenAddress, chainKey)],
    getAmount: (walletAddress, tokenAddress) =>
      mapAmount.get(
        `${walletAddress}:${formatTokenAddress(tokenAddress, chainKey)}`,
      ) || null,
  };
};
