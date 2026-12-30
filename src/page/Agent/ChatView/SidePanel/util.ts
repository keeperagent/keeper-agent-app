import {
  MAP_CHAIN_KEY_TO_NATIVE_SYMBOL,
  SOL_MINT_ADDRESS,
  TOKEN_LOGO_URL,
} from "@/electron/constant";
import {
  EVM_NATIVE_ADDRESS,
  NATIVE_TOKEN_ADDRESS,
} from "@/electron/service/walletBalance/config";
import { EMPTY_STRING } from "@/config/constant";
import solImg from "@/asset/chain/sol.svg";
import ethImg from "@/asset/chain/eth.png";
import bnbImg from "@/asset/chain/bnb.png";
import polygonImg from "@/asset/chain/polygon.webp";
import avaxImg from "@/asset/chain/avax.png";
import sonicImg from "@/asset/chain/sonic.png";
import berachainImg from "@/asset/chain/berachain.png";
import monadImg from "@/asset/chain/monad.svg";
import hyperevmImg from "@/asset/chain/hyperevm.svg";

const MILLION = 1000000;
const SMALLEST_AMOUNT = 0.0001;

const compactFormat = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});

const normalFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 4,
});

// example: "1850000" => "1.85M", "4.213894712" => "4.2139", "0.00000412" => "<0.0001"
export const formatTokenAmount = (amount: string): string => {
  const value = Number(amount) || 0;
  if (value >= MILLION) {
    return compactFormat.format(value);
  }
  if (value > 0 && value < SMALLEST_AMOUNT) {
    return `<${SMALLEST_AMOUNT}`;
  }
  return normalFormat.format(value);
};

// all digits, with commas only before the dot. Example: "1850000.123456" => "1,850,000.123456"
export const formatFullAmount = (amount: string): string => {
  const [whole, fraction] = amount.split(".");
  const wholeWithComma = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction ? `${wholeWithComma}.${fraction}` : wholeWithComma;
};

// always 2 digits after the dot, example: "$1,284.60"
export const USD_FORMAT_OPTION: Intl.NumberFormatOptions = {
  style: "currency",
  currency: "USD",
};

const usdFormat = new Intl.NumberFormat("en-US", USD_FORMAT_OPTION);

export const formatUsdValue = (value?: number): string =>
  value ? usdFormat.format(value) : EMPTY_STRING;

// example: "now", "2m", "3h", "5d"
export const formatShortTime = (time: number, currentTime: number): string => {
  const totalMinute = Math.floor((currentTime - time) / (60 * 1000));
  if (totalMinute < 1) {
    return "now";
  }
  if (totalMinute < 60) {
    return `${totalMinute}m`;
  }
  const totalHour = Math.floor(totalMinute / 60);
  if (totalHour < 24) {
    return `${totalHour}h`;
  }
  return `${Math.floor(totalHour / 24)}d`;
};

const mapNativeLogo: Record<string, string> = {
  SOL: solImg,
  ETH: ethImg,
  BNB: bnbImg,
  POL: polygonImg,
  AVAX: avaxImg,
  SONIC: sonicImg,
  BERA: berachainImg,
  MON: monadImg,
  HYPE: hyperevmImg,
};

const listNativeAddress = [
  NATIVE_TOKEN_ADDRESS,
  EVM_NATIVE_ADDRESS,
  SOL_MINT_ADDRESS,
];

// checks the address, because any token can call itself "SOL"
export const getTokenLogo = (
  chainKey?: string,
  tokenAddress?: string,
): string | undefined => {
  if (!chainKey || !tokenAddress) {
    return undefined;
  }
  return listNativeAddress.includes(tokenAddress)
    ? mapNativeLogo[MAP_CHAIN_KEY_TO_NATIVE_SYMBOL[chainKey]]
    : `${TOKEN_LOGO_URL}${chainKey}/${tokenAddress}`;
};
