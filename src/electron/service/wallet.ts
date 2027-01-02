import xlsx from "xlsx";
import { ethers } from "ethers";
import {
  generateMnemonic,
  validateMnemonic,
  mnemonicToSeed,
} from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { Account } from "@aptos-labs/ts-sdk";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { Keypair } from "@solana/web3.js";
import { HDKey } from "micro-key-producer/slip10.js";
import bs58 from "bs58";
import { CHAIN_TYPE } from "@/electron/constant";
import { isEncryptedText } from "@/electron/encryptedText";
import { walletDB } from "@/electron/database/wallet";
import { IWallet } from "@/electron/type";
import { exportDataToExcel, logEveryWhere } from "./util";
import { normalizeSeedPhrase } from "./secretGuard";
import {
  encryptionService,
  checkDecryptResult,
  unlockItem,
  CANNOT_DECRYPT_ERROR,
} from "./encrypt";

export const WALLET_SHEET_HEADER = {
  ADDRESS: "Address",
  PHRASE: "Phrase",
  PRIVATE_KEY: "Private_Key",
  IS_ENCRYPTED: "Is_Encrypted",
};

const LIST_SECRET_FIELD = ["address", "phrase", "privateKey"];

const normalizeWallet = (wallet: IWallet): IWallet => {
  const result: any = { ...wallet };
  LIST_SECRET_FIELD.forEach((field) => {
    if (typeof result[field] === "string") {
      result[field] = result[field].trim();
    }
  });

  const phrase = normalizeSeedPhrase(result.phrase || "");
  if (validateMnemonic(phrase, wordlist)) {
    result.phrase = phrase;
  }
  return result;
};

const convertWalletDataToExcelData = (
  listWalletData: IWallet[],
  encryptKey?: string,
) => {
  const excelData = [];
  if (listWalletData.length === 0) {
    return { excelData: [], lockedCount: 0 };
  }

  const sheetHeader = [
    WALLET_SHEET_HEADER.ADDRESS,
    WALLET_SHEET_HEADER.PHRASE,
    WALLET_SHEET_HEADER.PRIVATE_KEY,
    WALLET_SHEET_HEADER.IS_ENCRYPTED,
  ];

  // Push column name
  excelData.push(sheetHeader);

  let lockedCount = 0;
  let hasOpened = false;

  // Iterate through each object in data
  for (const wallet of listWalletData) {
    const row: any[] = [];

    let walletData: any = wallet;
    let isEncrypted = wallet?.isEncrypted ? "1" : "0";

    if (encryptKey && wallet?.isEncrypted) {
      const decrypted = decryptWallet({ ...wallet }, encryptKey);
      const { isLocked, isOpened } = checkDecryptResult(
        wallet,
        decrypted,
        LIST_SECRET_FIELD,
      );
      if (isOpened) {
        hasOpened = true;
      }
      // keep it encrypted in the file, never write empty cells
      if (isLocked) {
        lockedCount += 1;
      } else {
        walletData = decrypted;
        isEncrypted = "0";
      }
    }

    row.push(walletData?.address);
    row.push(walletData?.phrase);
    row.push(walletData?.privateKey);
    row.push(isEncrypted);

    excelData.push(row);
  }

  if (lockedCount > 0 && !hasOpened) {
    throw Error(CANNOT_DECRYPT_ERROR);
  }

  return { excelData, lockedCount };
};

const importWalletFromFile = async (
  listFilePath: string[],
  walletGroupId: number,
  encryptKey?: string,
): Promise<Error | null> => {
  const listWallet: IWallet[] = [];
  let importErr: Error | null = null;
  const encryptPlainText = (value?: string) =>
    value && !isEncryptedText(value)
      ? encryptionService.encryptData(value, encryptKey)
      : value;

  listFilePath.forEach((filePath: string) => {
    const workbook = xlsx.readFile(filePath);

    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const listData = xlsx.utils.sheet_to_json(sheet);
    listData.forEach((data: any) => {
      const { phrase, address, privateKey } = normalizeWallet({
        phrase: data[WALLET_SHEET_HEADER.PHRASE],
        address: data[WALLET_SHEET_HEADER.ADDRESS],
        privateKey: data[WALLET_SHEET_HEADER.PRIVATE_KEY],
      });
      // check the text itself, the "Is_Encrypted" column can be changed in Excel
      const listValue = [phrase, address, privateKey].filter(Boolean);
      const listEncrypted = listValue.filter(isEncryptedText);
      const isEncrypted = listEncrypted.length > 0;
      const hasPlainText = listEncrypted.length < listValue.length;

      // for example a new private key typed into an exported file
      if (isEncrypted && hasPlainText) {
        const isWrongKey = listEncrypted.some(
          (value) => !encryptionService.decryptData(value, encryptKey),
        );
        if (!encryptKey || isWrongKey) {
          importErr = Error(
            "Some wallets have both encrypted and normal values: enter the right encrypt key. Nothing was imported",
          );
        }
      }

      if (phrase || address || privateKey) {
        let wallet: IWallet = {
          phrase,
          address,
          privateKey,
          groupId: walletGroupId,
          index: 0,
          isEncrypted,
        };
        // never encrypt a second time
        if (encryptKey && hasPlainText) {
          wallet = {
            ...wallet,
            address: encryptPlainText(address),
            phrase: encryptPlainText(phrase),
            privateKey: encryptPlainText(privateKey),
            isEncrypted: true,
          };
        }
        listWallet.push(wallet);
      }
    });
  });

  if (importErr) {
    return importErr;
  }
  return walletDB.createBulkWallet(listWallet);
};

const exportWallet = async ({
  groupId,
  folderPath,
  fileName,
  encryptKey,
  listWalletId,
}: {
  groupId: number;
  folderPath: string;
  fileName: string;
  encryptKey?: string;
  listWalletId: number[];
}): Promise<[number, Error | null]> => {
  try {
    if (!groupId) {
      return [0, Error("@groupId is empty")];
    }
    if (!folderPath) {
      return [0, Error("@folderPath is empty")];
    }

    let currentPage = 1;
    const pageSize = 1000;
    let listWallet: IWallet[] = [];

    while (true) {
      const [res] = await walletDB.getListWallet({
        page: currentPage,
        pageSize,
        groupId,
      });

      let listData = res?.data || [];
      if (listData.length === 0) {
        break;
      }

      if (listWalletId?.length > 0) {
        listData = listData?.filter((wallet) =>
          listWalletId?.includes(wallet.id!),
        );
      }
      listWallet = [...listWallet, ...listData];
      if (
        listWalletId?.length > 0 &&
        listWallet?.length === listWalletId?.length
      ) {
        break;
      }

      currentPage += 1;
    }

    const { excelData, lockedCount } = convertWalletDataToExcelData(
      listWallet,
      encryptKey,
    );

    await exportDataToExcel(excelData, `${folderPath}/${fileName}.xlsx`);
    return [lockedCount, null];
  } catch (err: any) {
    logEveryWhere({ message: `exportWallet() error: ${err?.message}` });
    return [0, err];
  }
};

const createRandomWallet = async ({
  batchSize,
  groupId,
  encryptKey,
  chainType,
}: {
  batchSize: number;
  groupId: number;
  encryptKey?: string;
  chainType?: string;
}): Promise<Error | null> => {
  const listWallet: IWallet[] = [];

  while (true) {
    let wallet: IWallet = {};
    if (chainType === CHAIN_TYPE.EVM) {
      wallet = createEVMWallet();
    } else if (chainType === CHAIN_TYPE.APTOS) {
      wallet = createAptosWallet();
    } else if (chainType === CHAIN_TYPE.SUI) {
      wallet = createSuiWallet();
    } else if (chainType === CHAIN_TYPE.SOLANA) {
      wallet = await createSolanaWallet();
    }

    wallet = {
      groupId,
      index: 0, // index of derivative path in HD wallet
      ...wallet,
    };

    if (encryptKey) {
      wallet = encryptWallet(wallet, encryptKey);
    }
    listWallet.push(wallet);

    if (listWallet.length === batchSize) {
      break;
    }
  }

  return walletDB.createBulkWallet(listWallet);
};

const createWalletFromPhrase = async ({
  phrase: inputPhrase,
  batchSize,
  groupId,
  startIndex,
  encryptKey,
  chainType,
}: {
  phrase: string;
  batchSize: number;
  groupId: number;
  startIndex: number;
  encryptKey?: string;
  chainType?: string;
}): Promise<
  [{ totalWallet: number; duration: number } | null, Error | null]
> => {
  try {
    const phrase = normalizeSeedPhrase(inputPhrase);
    if (!validateMnemonic(phrase, wordlist)) {
      return [null, Error("Invalid phrase")];
    }

    const startTime = new Date().getTime();
    const listWallet: IWallet[] = [];

    for (let i = 0; i < batchSize; i++) {
      const index = i + startIndex;
      let wallet: IWallet = {};

      if (chainType === CHAIN_TYPE.EVM) {
        wallet = createEVMWalletFromPhrase(phrase, index);
      } else if (chainType === CHAIN_TYPE.APTOS) {
        wallet = createAptosWalletFromPhrase(phrase, index);
      } else if (chainType === CHAIN_TYPE.SUI) {
        wallet = createSuiWalletFromPhrase(phrase, index);
      } else if (chainType === CHAIN_TYPE.SOLANA) {
        wallet = await createSolanaWalletFromPhrase(phrase, index);
      }

      wallet = {
        groupId,
        index,
        ...wallet,
      };
      if (encryptKey) {
        wallet = encryptWallet(wallet, encryptKey);
      }
      listWallet.push(wallet);
    }

    const endTime = new Date().getTime();
    const saveError = await walletDB.createBulkWallet(listWallet);
    if (saveError) {
      return [null, saveError];
    }

    return [
      {
        totalWallet: listWallet.length,
        duration: Math.round((endTime - startTime) / 1000),
      },
      null,
    ];
  } catch (err: any) {
    logEveryWhere({
      message: `createWalletFromPhrase() error: ${err?.message}`,
    });
    return [null, err];
  }
};

const decryptWallet = (wallet: IWallet, encryptKey?: string): IWallet => {
  if (!encryptKey || !wallet?.isEncrypted) {
    return wallet;
  }

  return {
    ...wallet,
    address: wallet?.address
      ? encryptionService.decryptData(wallet?.address, encryptKey)
      : wallet?.address,
    phrase: wallet?.phrase
      ? encryptionService.decryptData(wallet?.phrase, encryptKey)
      : wallet?.phrase,
    privateKey: wallet?.privateKey
      ? encryptionService.decryptData(wallet?.privateKey, encryptKey)
      : wallet?.privateKey,
    isEncrypted: false,
  };
};

const encryptWallet = (wallet: IWallet, encryptKey?: string): IWallet => {
  if (!encryptKey) {
    return { ...wallet, isEncrypted: false };
  }

  return {
    ...wallet,
    address: wallet?.address
      ? encryptionService.encryptData(wallet?.address, encryptKey)
      : wallet?.address,
    phrase: wallet?.phrase
      ? encryptionService.encryptData(wallet?.phrase, encryptKey)
      : wallet?.phrase,
    privateKey: wallet?.privateKey
      ? encryptionService.encryptData(wallet?.privateKey, encryptKey)
      : wallet?.privateKey,
    isEncrypted: true,
  };
};

const createEVMWallet = (): IWallet => {
  const account = ethers.Wallet.createRandom();
  return {
    phrase: account?.mnemonic?.phrase!,
    address: account?.address?.toLowerCase(),
    privateKey: account?.privateKey.toString(),
  };
};

const createEVMWalletFromPhrase = (phrase: string, index: number): IWallet => {
  const path = `m/44'/60'/0'/0/${index}`;
  const account = ethers.Wallet.fromMnemonic(phrase, path);
  return {
    phrase: account?.mnemonic?.phrase!,
    address: account?.address?.toLowerCase(),
    privateKey: account?.privateKey.toString(),
  };
};

const createAptosWalletFromPhrase = (
  phrase: string,
  index: number,
): IWallet => {
  const path = `m/44'/637'/${index}'/0'/0'`;

  const newAccount = Account.fromDerivationPath({
    path,
    mnemonic: phrase,
  });

  return {
    phrase,
    address: newAccount.accountAddress.toString(),
    privateKey: newAccount.privateKey.toString(),
  };
};

const createAptosWallet = (): IWallet => {
  const phrase = generateMnemonic(wordlist);
  const path = `m/44'/637'/0'/0'/0'`;

  const newAccount = Account.fromDerivationPath({
    path,
    mnemonic: phrase,
  });

  return {
    phrase,
    address: newAccount.accountAddress.toString(),
    privateKey: newAccount.privateKey.toString(),
  };
};

const createSuiWallet = (): IWallet => {
  const phrase = generateMnemonic(wordlist);
  const path = `m/44'/784'/0'/0'/0'`;

  const newAccount = Ed25519Keypair.deriveKeypair(phrase, path);
  return {
    phrase,
    address: newAccount.toSuiAddress(),
    privateKey: newAccount.getSecretKey(),
  };
};

const createSuiWalletFromPhrase = (phrase: string, index: number): IWallet => {
  const path = `m/44'/784'/${index}'/0'/0'`;

  const newAccount = Ed25519Keypair.deriveKeypair(phrase, path);
  return {
    phrase,
    address: newAccount.toSuiAddress(),
    privateKey: newAccount.getSecretKey(),
  };
};

const createSolanaWallet = async (): Promise<IWallet> => {
  const phrase = generateMnemonic(wordlist);
  const wallet = await createSolanaWalletFromPhrase(phrase, 0);
  return wallet;
};

const createSolanaWalletFromPhrase = async (
  phrase: string,
  index: number,
): Promise<IWallet> => {
  const seed = await mnemonicToSeed(phrase, "");
  const path = `m/44'/501'/${index}'/0'`;
  const hdkey = HDKey.fromMasterSeed(seed);
  const keypair = Keypair.fromSeed(hdkey.derive(path).privateKey);
  return {
    phrase,
    address: keypair.publicKey.toBase58(),
    privateKey: bs58.encode(keypair.secretKey),
  };
};

const unlockWallet = (wallet: IWallet, encryptKey: string): IWallet =>
  unlockItem(wallet, LIST_SECRET_FIELD, encryptKey);

/**
 * Prepare an edited wallet before saving it. A value that is still encrypted is
 * kept as it is. One wallet can't mix normal text and encrypted text, or two keys.
 */
const encryptEditedWallet = (
  wallet: IWallet,
  encryptKey?: string,
): [IWallet | null, Error | null] => {
  const listValue = LIST_SECRET_FIELD.map(
    (field) => (wallet as any)[field],
  ).filter(Boolean);
  const listLockedValue = listValue.filter((value) => isEncryptedText(value));

  if (listLockedValue.length === 0) {
    return [encryptWallet(wallet, encryptKey), null];
  }
  // no key means the switch is off, but a locked value can't be turned back into normal text
  if (!encryptKey) {
    return [
      null,
      Error("Unlock this wallet with its encrypt key to turn encryption off"),
    ];
  }

  const unlockedWallet = unlockWallet(wallet, encryptKey);
  if (unlockedWallet === wallet) {
    return [
      null,
      Error("This wallet is already encrypted with a different key"),
    ];
  }
  return [encryptWallet(unlockedWallet, encryptKey), null];
};

export {
  importWalletFromFile,
  exportWallet,
  createRandomWallet,
  createWalletFromPhrase,
  normalizeWallet,
  decryptWallet,
  encryptWallet,
  unlockWallet,
  encryptEditedWallet,
};
