import _ from "lodash";
import { AccountInfo, Connection, PublicKey } from "@solana/web3.js";
import {
  AccountLayout,
  ExtensionType,
  Mint,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  getExtensionData,
  unpackMint,
} from "@solana/spl-token";
import { ITokenInfo } from "@/electron/type";
import { SOL_MINT_ADDRESS } from "@/electron/constant";
import { SolanaProvider } from "@/electron/simulator/category/onchain/solana";
import { NATIVE_TOKEN_ADDRESS, SOLANA_CHAIN_KEY } from "./config";
import { IBalanceItem, IBalanceReader } from "./type";
import { askNode } from "./util";

const MAX_ACCOUNT_PER_REQUEST = 100; // limit of getMultipleAccounts
const METADATA_PROGRAM_ID = new PublicKey(
  "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s",
);

const solanaProvider = new SolanaProvider();

const readText = (data: Buffer, offset: number): [string, number] => {
  const length = data.readUInt32LE(offset);
  const start = offset + 4;
  const text = data
    .subarray(start, start + length)
    .toString("utf8")
    .replace(/\0/g, "")
    .trim();
  return [text, start + length];
};

// the name comes first, then the symbol
const decodeNameAndSymbol = (
  data: Buffer,
  offset: number,
): { name?: string; symbol?: string } => {
  try {
    const [name, nextOffset] = readText(data, offset);
    const [symbol] = readText(data, nextOffset);
    return { name, symbol };
  } catch {
    return {};
  }
};

const getMetadataAddress = (mintAddress: PublicKey): PublicKey =>
  PublicKey.findProgramAddressSync(
    [
      Buffer.from("metadata"),
      METADATA_PROGRAM_ID.toBuffer(),
      mintAddress.toBuffer(),
    ],
    METADATA_PROGRAM_ID,
  )[0];

// token accounts belong to the same program as tokens, so the data is checked too
const decodeMint = (
  address: string,
  account: AccountInfo<Buffer> | null,
): Mint | null => {
  const isTokenProgram =
    account?.owner.equals(TOKEN_PROGRAM_ID) ||
    account?.owner.equals(TOKEN_2022_PROGRAM_ID);
  if (!account || !isTokenProgram) {
    return null;
  }

  try {
    const mint = unpackMint(new PublicKey(address), account, account.owner);
    return mint.isInitialized ? mint : null;
  } catch {
    return null;
  }
};

// a token can keep its name in itself (Token-2022) or in a metadata account
const getNameAndSymbol = (
  mint: Mint,
  metadataAccount: AccountInfo<Buffer> | null,
) => {
  const ownMetadata = getExtensionData(
    ExtensionType.TokenMetadata,
    mint.tlvData,
  );
  if (ownMetadata) {
    return decodeNameAndSymbol(ownMetadata, 32 + 32);
  }
  if (metadataAccount) {
    return decodeNameAndSymbol(Buffer.from(metadataAccount.data), 1 + 32 + 32);
  }
  return {};
};

export const createSolanaReader = (listEndpoint: string[]): IBalanceReader => {
  // "confirmed" shows a swap right away, the default waits about 15 seconds
  const getListAccount = (
    listAddress: PublicKey[],
  ): Promise<(AccountInfo<Buffer> | null)[]> =>
    askNode<Connection, (AccountInfo<Buffer> | null)[]>(
      () => solanaProvider.getNextProvider(listEndpoint),
      (provider) => provider.getMultipleAccountsInfo(listAddress, "confirmed"),
    );

  const readBatchTokenInfo = async (
    listAddress: string[],
  ): Promise<ITokenInfo[]> => {
    const listMintAddress = listAddress.map(
      (address) => new PublicKey(address),
    );
    const listMintAccount = await getListAccount(listMintAddress);
    const listMetadataAccount = await getListAccount(
      listMintAddress.map(getMetadataAddress),
    );

    return listAddress.map((address, index) => {
      const mint = decodeMint(address, listMintAccount[index]);
      if (!mint) {
        return { chainId: SOLANA_CHAIN_KEY, address, isToken: false };
      }
      const { name, symbol } = getNameAndSymbol(
        mint,
        listMetadataAccount[index],
      );

      return {
        chainId: SOLANA_CHAIN_KEY,
        address,
        isToken: true,
        name,
        symbol: address === SOL_MINT_ADDRESS ? "WSOL" : symbol,
        decimals: mint.decimals,
        tokenProgram: listMintAccount[index]?.owner.toBase58(),
      };
    });
  };

  const readTokenInfo = async (
    listAddress: string[],
  ): Promise<ITokenInfo[]> => {
    const listResult: ITokenInfo[] = [];
    for (const listBatch of _.chunk(listAddress, MAX_ACCOUNT_PER_REQUEST)) {
      const listTokenInfo = await readBatchTokenInfo(listBatch);
      listResult.push(...listTokenInfo);
    }
    return listResult;
  };

  const getBalanceAddress = ({ walletAddress, token }: IBalanceItem) => {
    const owner = new PublicKey(walletAddress);
    if (token.address === NATIVE_TOKEN_ADDRESS) {
      return owner;
    }
    return getAssociatedTokenAddressSync(
      new PublicKey(token.address),
      owner,
      true,
      new PublicKey(token.tokenProgram || TOKEN_PROGRAM_ID),
    );
  };

  const readBalance = async (listItem: IBalanceItem[]) => {
    const listAccount = await getListAccount(listItem.map(getBalanceAddress));

    return listItem.map((item, index) => {
      const account = listAccount[index];
      // no account on the chain means the wallet never had this token
      if (!account) {
        return BigInt(0);
      }
      if (item.token.address === NATIVE_TOKEN_ADDRESS) {
        return BigInt(account.lamports);
      }
      // the address can hold SOL without being a token account yet
      if (account.data.length < AccountLayout.span) {
        return BigInt(0);
      }
      return AccountLayout.decode(account.data).amount;
    });
  };

  return {
    isValidAddress: (address) => solanaProvider.isValidAddress(address),
    readTokenInfo,
    readBalance,
    batchSize: MAX_ACCOUNT_PER_REQUEST,
  };
};
