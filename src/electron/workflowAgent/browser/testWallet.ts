// The recording browser's test wallet: a new random wallet for every session
import crypto from "crypto";
import { ethers } from "ethers";
import type { BrowserContext, Page } from "playwright-core";
import { IMPORT_WALLET_TYPE } from "@/electron/constant";
import { MartianWallet } from "@/electron/simulator/category/wallet/martian";
import { Metamask } from "@/electron/simulator/category/wallet/metamask";
import { PhantomWallet } from "@/electron/simulator/category/wallet/phantom";
import { RabbyWallet } from "@/electron/simulator/category/wallet/rabby";
import { WalletName } from "../catalog/types";
import { generateWalletPassword } from "../service/walletPassword";
import type { WalletTarget } from "./popupWatcher";

const FLOW_PROFILE = { threadID: "wfa_explore" };

const IMPORT_WALLET = {
  [WalletName.METAMASK]: new Metamask().import,
  [WalletName.RABBY]: new RabbyWallet().imporWallet,
  [WalletName.PHANTOM]: new PhantomWallet().importWallet,
  [WalletName.MARTIAN]: new MartianWallet().importWallet,
};

const createPhrase = (): string =>
  ethers.utils.entropyToMnemonic(crypto.randomBytes(16));

export const prepareTestWallet = async (
  context: BrowserContext,
  page: Page,
  wallet: WalletTarget,
): Promise<string | null> => {
  try {
    const nodeConfig = {
      name: "Test wallet",
      sleep: 0,
      importType: IMPORT_WALLET_TYPE.IMPORT_BY_SEED_PHRASE, // Rabby only
      seedPhrase: createPhrase(),
      password: generateWalletPassword(),
      extensionID: wallet.extensionId,
    };
    const importWallet = IMPORT_WALLET[wallet.name];
    await importWallet(page, nodeConfig, [], FLOW_PROFILE, context);
    return null;
  } catch (err: any) {
    const message = String(err?.message || err).split("\n")[0];
    return `The test wallet could not be set up: ${message}`;
  }
};
