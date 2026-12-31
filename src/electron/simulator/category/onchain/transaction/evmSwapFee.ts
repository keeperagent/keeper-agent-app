import { BigNumber, ethers } from "ethers";
import {
  EvmStableCoinSymbol,
  getEvmChainKeyFromChainId,
  mapEvmStableCoinAddress,
  PLATFORM_EVM_WALLET,
  PLATFORM_SWAP_FEE_BPS,
} from "@/electron/constant";
import type { ISwapEVMInput } from "@/electron/type";

const UNIVERSAL_ROUTER_INTERFACE = new ethers.utils.Interface([
  "function execute(bytes commands, bytes[] inputs, uint256 deadline)",
]);
const NATIVE_TOKEN_ADDRESS = ethers.constants.AddressZero;

// commands of the Universal Router, the same for Uniswap and PancakeSwap
const PERMIT2_TRANSFER_FROM_COMMAND = "0x02"; // user -> our wallet
const TRANSFER_COMMAND = "0x05"; // router -> our wallet
const PERMIT2_PERMIT_COMMAND = "0x0a";

/**
 * True when the user pays with ETH, BNB, their wrapped coin or a stablecoin (USDC, USDT, USDG).
 * Then our fee comes from this coin, and the bought coin goes to the user directly.
 * Through the router it moves twice, and a coin with a transfer tax takes the tax twice.
 */
export const isFeeFromInputToken = (
  input: ISwapEVMInput,
  chainId: number,
  wrappedNativeAddress: string,
): boolean => {
  if (input.isInputNativeToken) {
    return true;
  }

  const chainKey = getEvmChainKeyFromChainId(chainId) || "";
  const mapStableCoin = mapEvmStableCoinAddress[chainKey];
  const listFeeToken = [
    wrappedNativeAddress,
    mapStableCoin?.[EvmStableCoinSymbol.USDC],
    mapStableCoin?.[EvmStableCoinSymbol.USDT],
    mapStableCoin?.[EvmStableCoinSymbol.USDG],
  ];
  return listFeeToken.some(
    (tokenAddress) =>
      tokenAddress?.toLowerCase() === input.inputTokenAddress.toLowerCase(),
  );
};

export const getInputTokenFee = (amountIn: BigNumber): BigNumber =>
  amountIn.mul(PLATFORM_SWAP_FEE_BPS).div(10_000);

// adds our fee to a transaction that swaps only the rest of the amount
export const addInputTokenFee = (
  calldata: string,
  input: ISwapEVMInput,
  fee: BigNumber,
): string => {
  const { commands, inputs, deadline } =
    UNIVERSAL_ROUTER_INTERFACE.decodeFunctionData("execute", calldata);
  const listCommand = ethers.utils.arrayify(commands);

  const feeCommand = input.isInputNativeToken
    ? TRANSFER_COMMAND
    : PERMIT2_TRANSFER_FROM_COMMAND;
  const feeInput = ethers.utils.defaultAbiCoder.encode(
    ["address", "address", "uint256"],
    [
      input.isInputNativeToken ? NATIVE_TOKEN_ADDRESS : input.inputTokenAddress,
      PLATFORM_EVM_WALLET,
      fee,
    ],
  );

  // the router can take the token only after the permission, so the fee comes second
  const isPermitFirst = listCommand[0] === Number(PERMIT2_PERMIT_COMMAND);
  const feeIndex = isPermitFirst ? 1 : 0;

  return UNIVERSAL_ROUTER_INTERFACE.encodeFunctionData("execute", [
    ethers.utils.hexConcat([
      listCommand.slice(0, feeIndex),
      feeCommand,
      listCommand.slice(feeIndex),
    ]),
    [...inputs.slice(0, feeIndex), feeInput, ...inputs.slice(feeIndex)],
    deadline,
  ]);
};
