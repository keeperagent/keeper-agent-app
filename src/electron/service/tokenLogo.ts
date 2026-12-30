import { app } from "electron";
import axios from "axios";
import fs from "fs-extra";
import path from "path";
import { ethers } from "ethers";
import { isValidSolanaAddress } from "@/electron/agentCore/baseTool/utils";
import { KYBERSWAP_CHAIN_KEY, TOKEN_LOGO_FOLDER } from "@/electron/constant";
import type { IDexscreenerPool } from "@/electron/simulator/category/pricing/dexscreener";
import { getListDexscreenerPool } from "./limit/dexscreenerApi";
import { logEveryWhere } from "./util";
import { SOLANA_CHAIN_KEY, formatTokenAddress } from "./walletBalance/config";

const LOGO_HOST = "cdn.dexscreener.com";
const LOGO_SIZE = "64"; // px
const MAX_FILE_SIZE = 200 * 1024;
const REQUEST_TIMEOUT = 10000;
const WAIT_BEFORE_ASK_AGAIN = 4 * 60 * 60 * 1000; // 4 hours, for a token without a logo

// every PNG or JPG file starts with these bytes
const PNG_START = "89504e470d0a1a0a";
const JPG_START = "ffd8ff";

type ILogoFile = { data: Buffer; contentType: string };
type ILogoLink = { link: string; time: number }; // empty link: the token has no logo

const mapContentType: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

const mapLogoLink = new Map<string, ILogoLink>();
const mapRunning = new Map<string, Promise<ILogoFile | null>>();

const getLogoKey = (chainKey: string, address: string): string =>
  `${chainKey}_${address}`;

export const saveLogoLink = (
  chainKey: string,
  address: string,
  listPool: IDexscreenerPool[],
): string => {
  const poolWithLogo = listPool.find(
    (pool) =>
      formatTokenAddress(pool.baseToken?.address || "", chainKey) === address &&
      Boolean(pool.info?.imageUrl),
  );
  const link = poolWithLogo?.info?.imageUrl || "";
  mapLogoLink.set(getLogoKey(chainKey, address), {
    link,
    time: new Date().getTime(),
  });
  return link;
};

const getImageExtension = (data: Buffer): string => {
  if (data.subarray(0, 8).toString("hex") === PNG_START) {
    return "png";
  }
  if (data.subarray(0, 3).toString("hex") === JPG_START) {
    return "jpg";
  }
  const isWebp =
    data.subarray(0, 4).toString("latin1") === "RIFF" &&
    data.subarray(8, 12).toString("latin1") === "WEBP";
  return isWebp ? "webp" : "";
};

const isValidToken = (chainKey: string, address: string): boolean => {
  if (chainKey === SOLANA_CHAIN_KEY) {
    return isValidSolanaAddress(address);
  }
  const listEvmChain = Object.values(KYBERSWAP_CHAIN_KEY) as string[];
  return listEvmChain.includes(chainKey) && ethers.utils.isAddress(address);
};

const getLogoLink = async (
  chainKey: string,
  address: string,
): Promise<string> => {
  const saved = mapLogoLink.get(getLogoKey(chainKey, address));
  if (
    saved &&
    (saved.link || new Date().getTime() - saved.time < WAIT_BEFORE_ASK_AGAIN)
  ) {
    return saved.link;
  }

  const listPool: IDexscreenerPool[] = await getListDexscreenerPool(
    chainKey,
    address,
    REQUEST_TIMEOUT,
  );
  return saveLogoLink(chainKey, address, listPool);
};

const downloadImage = async (link: string): Promise<Buffer> => {
  const url = new URL(link);
  if (url.protocol !== "https:" || url.host !== LOGO_HOST) {
    throw new Error(`Logo from an unknown site: ${url.host}`);
  }
  url.searchParams.set("width", LOGO_SIZE);
  url.searchParams.set("height", LOGO_SIZE);

  const response = await axios.get(url.toString(), {
    responseType: "arraybuffer",
    timeout: REQUEST_TIMEOUT,
    maxContentLength: MAX_FILE_SIZE,
    maxRedirects: 0,
  });
  return Buffer.from(response.data);
};

const readSavedLogo = async (logoKey: string): Promise<ILogoFile | null> => {
  const folder = path.join(app.getPath("userData"), TOKEN_LOGO_FOLDER);
  for (const [extension, contentType] of Object.entries(mapContentType)) {
    const filePath = path.join(folder, `${logoKey}.${extension}`);
    if (await fs.pathExists(filePath)) {
      return { data: await fs.readFile(filePath), contentType };
    }
  }
  return null;
};

const loadLogo = async (
  chainKey: string,
  address: string,
): Promise<ILogoFile | null> => {
  const logoKey = getLogoKey(chainKey, address);
  try {
    const savedLogo = await readSavedLogo(logoKey);
    if (savedLogo) {
      return savedLogo;
    }

    const link = await getLogoLink(chainKey, address);
    if (!link) {
      return null;
    }
    const data = await downloadImage(link);
    const extension = getImageExtension(data);
    if (!extension) {
      throw new Error("The logo is not a PNG, JPG or WebP picture");
    }

    const folder = path.join(app.getPath("userData"), TOKEN_LOGO_FOLDER);
    const filePath = path.join(folder, `${logoKey}.${extension}`);
    await fs.ensureDir(folder);
    await fs.writeFile(`${filePath}.tmp`, data);
    await fs.move(`${filePath}.tmp`, filePath, { overwrite: true });
    return { data, contentType: mapContentType[extension] };
  } catch (err: any) {
    logEveryWhere({ message: `loadLogo() ${logoKey} error: ${err?.message}` });
    return null;
  }
};

export const getTokenLogo = async (
  chainKey: string,
  tokenAddress: string,
): Promise<ILogoFile | null> => {
  const address = formatTokenAddress(tokenAddress, chainKey);
  if (!isValidToken(chainKey, address)) {
    return null;
  }

  const logoKey = getLogoKey(chainKey, address);
  const running = mapRunning.get(logoKey);
  if (running) {
    return running;
  }
  const loading = loadLogo(chainKey, address).finally(() =>
    mapRunning.delete(logoKey),
  );
  mapRunning.set(logoKey, loading);
  return loading;
};
