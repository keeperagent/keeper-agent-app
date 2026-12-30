import _ from "lodash";
import { ethers } from "ethers";
import { ITokenInfo } from "@/electron/type";
import { EVMProvider } from "@/electron/simulator/category/onchain/evm";
import { NATIVE_TOKEN_ADDRESS, getMulticallAddress } from "./config";
import { IBalanceItem, IBalanceReader } from "./type";
import { askNode } from "./util";

const MAX_BALANCE_PER_REQUEST = 300;
const MAX_TOKEN_INFO_PER_REQUEST = 50;
const NUMBER_LENGTH = 32; // a number in an answer always takes 32 bytes
const MAX_DECIMALS = 255;

const multicallInterface = new ethers.utils.Interface([
  "function aggregate3(tuple(address target, bool allowFailure, bytes callData)[] calls) view returns (tuple(bool success, bytes returnData)[] returnData)",
  "function getEthBalance(address addr) view returns (uint256 balance)",
]);
const tokenInterface = new ethers.utils.Interface([
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function name() view returns (string)",
]);

type ICall = { target: string; allowFailure: boolean; callData: string };
type ICallResult = { success: boolean; returnData: string };

const evmProvider = new EVMProvider();

const decodeNumber = (result: ICallResult): bigint | null => {
  const isNumber =
    result.success &&
    ethers.utils.hexDataLength(result.returnData) >= NUMBER_LENGTH;
  return isNumber
    ? BigInt(ethers.utils.hexDataSlice(result.returnData, 0, NUMBER_LENGTH))
    : null;
};

const decodeText = (result: ICallResult): string | undefined => {
  if (!result.success) {
    return undefined;
  }
  try {
    // old tokens like MKR answer with a fixed 32 bytes text
    if (ethers.utils.hexDataLength(result.returnData) === NUMBER_LENGTH) {
      return ethers.utils.parseBytes32String(result.returnData);
    }
    const [text] = ethers.utils.defaultAbiCoder.decode(
      ["string"],
      result.returnData,
    );
    return text;
  } catch {
    return undefined;
  }
};

export const createEvmReader = (
  chainKey: string,
  chainId: string,
  listEndpoint: string[],
): IBalanceReader => {
  const multicallAddress = getMulticallAddress(chainKey);

  // many small questions in one request
  const askMany = async (listCall: ICall[]): Promise<ICallResult[]> => {
    const data = multicallInterface.encodeFunctionData("aggregate3", [
      listCall,
    ]);
    const answer = await askNode<ethers.providers.JsonRpcProvider, string>(
      () => evmProvider.getNextProvider(listEndpoint),
      (provider) => provider.call({ to: multicallAddress, data }),
    );
    const [listResult] = multicallInterface.decodeFunctionResult(
      "aggregate3",
      answer,
    );
    return listResult;
  };

  const createTokenCall = (
    target: string,
    functionName: string,
    listParam: string[] = [],
  ): ICall => ({
    target,
    allowFailure: true,
    callData: tokenInterface.encodeFunctionData(functionName, listParam),
  });

  const readBatchTokenInfo = async (
    listAddress: string[],
  ): Promise<ITokenInfo[]> => {
    const listCall = listAddress.flatMap((address) => [
      createTokenCall(address, "decimals"),
      createTokenCall(address, "balanceOf", [multicallAddress]),
      createTokenCall(address, "symbol"),
      createTokenCall(address, "name"),
    ]);
    const listResult = await askMany(listCall);

    return _.chunk(listResult, 4).map((listAnswer, index) => {
      const address = listAddress[index];
      const [decimalsAnswer, balanceAnswer, symbolAnswer, nameAnswer] =
        listAnswer;
      const decimals = decodeNumber(decimalsAnswer);
      const isToken =
        decimals !== null &&
        decimals <= BigInt(MAX_DECIMALS) &&
        decodeNumber(balanceAnswer) !== null;
      if (!isToken) {
        return { chainId, address, isToken: false };
      }

      return {
        chainId,
        address,
        isToken: true,
        symbol: decodeText(symbolAnswer),
        name: decodeText(nameAnswer),
        decimals: Number(decimals),
      };
    });
  };

  const readTokenInfo = async (
    listAddress: string[],
  ): Promise<ITokenInfo[]> => {
    const listResult: ITokenInfo[] = [];
    for (const listBatch of _.chunk(listAddress, MAX_TOKEN_INFO_PER_REQUEST)) {
      const listTokenInfo = await readBatchTokenInfo(listBatch);
      listResult.push(...listTokenInfo);
    }
    return listResult;
  };

  const readBalance = async (listItem: IBalanceItem[]) => {
    const listCall = listItem.map(({ walletAddress, token }) => {
      if (token.address === NATIVE_TOKEN_ADDRESS) {
        return {
          target: multicallAddress,
          allowFailure: true,
          callData: multicallInterface.encodeFunctionData("getEthBalance", [
            walletAddress,
          ]),
        };
      }
      return createTokenCall(token.address, "balanceOf", [walletAddress]);
    });
    const listResult = await askMany(listCall);
    return listResult.map(decodeNumber);
  };

  return {
    isValidAddress: (address) => ethers.utils.isAddress(address),
    readTokenInfo,
    readBalance,
    batchSize: MAX_BALANCE_PER_REQUEST,
  };
};
