import _ from "lodash";
import {
  Connection,
  PublicKey,
  LAMPORTS_PER_SOL,
  Transaction,
  SystemProgram,
  ComputeBudgetProgram,
  ParsedAccountData,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  getMint,
  createTransferCheckedInstruction,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddress,
  TOKEN_2022_PROGRAM_ID,
  Mint,
} from "@solana/spl-token";
import Big from "big.js";
import { TOKEN_TYPE } from "@/electron/constant";
import { logEveryWhere } from "@/electron/service/util";
import { sendWithTimeout } from "@/electron/simulator/util";
import { ListNodeEndpoint } from "./evm";
import { createSolanaProvider } from "./limitedProvider";
import { getKeypairFromPrivateKey } from "./util";
import { sendSolanaTransaction } from "./transaction/solana";

const TOKEN_METADATA_PROGRAM_ID = new PublicKey(
  "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s",
);

const decodeMetaplexSymbol = (data: Buffer): string | undefined => {
  try {
    let offset = 1 + 32 + 32;
    const nameLength = data.readUInt32LE(offset);
    offset += 4 + nameLength;
    const symbolLength = data.readUInt32LE(offset);
    offset += 4;
    const symbol = data
      .subarray(offset, offset + symbolLength)
      .toString("utf8")
      .replace(/\0/g, "")
      .trim();
    return symbol || undefined;
  } catch {
    return undefined;
  }
};

export class SolanaProvider {
  private provider: { [key: string]: Connection };
  private mapListNodeEndpoint: { [key: string]: ListNodeEndpoint };
  private mapTokenDecimal: { [key: string]: number };
  private mapTokenSymbol: { [key: string]: string | undefined };

  constructor() {
    this.provider = {};
    this.mapListNodeEndpoint = {};
    this.mapTokenDecimal = {};
    this.mapTokenSymbol = {};
  }

  // generate uniq key from @listNodeEndpoint
  getListProviderKey(listNodeEndpoint: string[]): string {
    return _.sortBy(listNodeEndpoint).join("-");
  }

  getNextProvider(
    listNodeEndpoint: string[],
  ): [Connection | null, string | null, Error | null] {
    if (listNodeEndpoint?.length === 0) {
      return [null, null, Error("node endpoint is empty")];
    }

    const key = this.getListProviderKey(listNodeEndpoint);
    if (!this.mapListNodeEndpoint[key]) {
      this.mapListNodeEndpoint[key] = {
        listEndpoint: listNodeEndpoint,
        currentIndex: 0,
      };
    }

    const { listEndpoint, currentIndex } = this.mapListNodeEndpoint[key];
    const nextKeyIndex = (currentIndex + 1) % listEndpoint?.length;
    const endpoint = listEndpoint[nextKeyIndex];
    if (!endpoint) {
      return [null, endpoint, Error("missing Node endpoint")];
    }

    this.mapListNodeEndpoint[key].currentIndex = nextKeyIndex;
    return [this.getProvider(endpoint), endpoint, null];
  }

  private formatKey(str: string): string {
    return str.toLowerCase();
  }

  isValidAddress(walletAddress: string): boolean {
    try {
      new PublicKey(walletAddress);
      return true;
    } catch {
      return false;
    }
  }

  getProvider(nodeEndpoint: string): Connection {
    let provider = this.provider[this.formatKey(nodeEndpoint)];
    if (provider) {
      return provider;
    }

    provider = createSolanaProvider(nodeEndpoint);
    this.provider[this.formatKey(nodeEndpoint)] = provider;
    return provider;
  }

  async convertTokenAmount(
    listNodeProvider: string[],
    tokenType: string,
    tokenAddress: string,
    rawAmount: string,
  ): Promise<[number | null, Error | null]> {
    let tokenAmount = 0;
    if (tokenType === TOKEN_TYPE.SOLANA_TOKEN) {
      const [provider, , err] = this.getNextProvider(listNodeProvider);
      if (err || !provider) {
        return [null, err];
      }
      const tokenDecimal = await this.getTokenDecimal(tokenAddress, provider);
      const balanceBigInt = new Big(rawAmount);
      tokenAmount = balanceBigInt.div(new Big(10).pow(tokenDecimal)).toNumber();
    } else if (tokenType === TOKEN_TYPE.NATIVE_TOKEN) {
      const balanceBigInt = new Big(rawAmount);
      tokenAmount = balanceBigInt
        .div(new Big(LAMPORTS_PER_SOL.toString()))
        .toNumber();
    }

    return [tokenAmount, null];
  }

  async getWalletBalance(
    listNodeProvider: string[],
    tokenType: string,
    walletAddress: string,
    contractAddress: string,
    timeout: number,
  ): Promise<[string | null, Error | null | undefined]> {
    let balance = null,
      error = null;
    if (tokenType === TOKEN_TYPE.NATIVE_TOKEN) {
      [balance, error] = await this.getNativeBalance(
        walletAddress,
        listNodeProvider,
        timeout,
      );
      return [balance, error];
    } else if (tokenType === TOKEN_TYPE.SOLANA_TOKEN) {
      [balance, error] = await this.getTokenBalance(
        walletAddress,
        contractAddress,
        listNodeProvider,
        timeout,
      );
    }
    if (error) {
      return [null, error];
    }

    return [balance, null];
  }

  async getNativeBalance(
    walletAddress: string,
    listNodeProvider: string[],
    timeout: number,
  ): Promise<[string | null, Error | null | undefined]> {
    try {
      if (!this.isValidAddress(walletAddress)) {
        return [null, Error("@walletAddress is not Solana address")];
      }

      const [provider, , err] = this.getNextProvider(listNodeProvider);
      if (err || !provider) {
        return [null, err];
      }

      const publicKey = new PublicKey(walletAddress);
      const balancePromise = provider?.getBalance(publicKey);
      const balance = await sendWithTimeout(balancePromise, timeout);
      const balanceBigInt = new Big(balance.toString());
      const balanceFloat = balanceBigInt.div(
        new Big(LAMPORTS_PER_SOL.toString()),
      );
      return [balanceFloat.toString(), null];
    } catch (error: any) {
      logEveryWhere({
        message: `Solana getNativeBalance() error: ${error?.message}`,
      });
      return [null, error];
    }
  }

  async getTokenDecimal(
    tokenAddress: string,
    provider: Connection,
  ): Promise<number> {
    if (this.mapTokenDecimal[this.formatKey(tokenAddress)]) {
      return this.mapTokenDecimal[this.formatKey(tokenAddress)];
    }

    const tokenPublicKey = new PublicKey(tokenAddress);
    let metadata: Mint | null = null;
    try {
      metadata = await getMint(
        provider,
        tokenPublicKey,
        "finalized",
        TOKEN_PROGRAM_ID,
      );
    } catch {
      metadata = null;
    }

    if (metadata === null) {
      try {
        metadata = await getMint(
          provider,
          tokenPublicKey,
          "finalized",
          TOKEN_2022_PROGRAM_ID,
        );
      } catch {
        metadata = null;
      }
    }

    if (metadata === null) {
      throw Error(`can not get decimals of token ${tokenAddress}`);
    }

    this.mapTokenDecimal[this.formatKey(tokenAddress)] = metadata?.decimals;
    return metadata?.decimals;
  }

  // Reads symbol from the Metaplex Token Metadata PDA
  async getTokenSymbol(
    tokenAddress: string,
    provider: Connection,
  ): Promise<string | undefined> {
    const cacheKey = this.formatKey(tokenAddress);
    if (cacheKey in this.mapTokenSymbol) {
      return this.mapTokenSymbol[cacheKey];
    }

    let symbol: string | undefined;
    try {
      const [metadataPda] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("metadata"),
          TOKEN_METADATA_PROGRAM_ID.toBuffer(),
          new PublicKey(tokenAddress).toBuffer(),
        ],
        TOKEN_METADATA_PROGRAM_ID,
      );

      const accountInfo = await provider.getAccountInfo(metadataPda);
      if (accountInfo?.data) {
        symbol = decodeMetaplexSymbol(accountInfo.data);
      }
    } catch {
      symbol = undefined;
    }

    this.mapTokenSymbol[cacheKey] = symbol;
    return symbol;
  }

  getTokenBalance = async (
    walletAddress: string,
    tokenAddress: string,
    listNodeProvider: string[],
    timeout: number,
  ): Promise<[string | null, Error | null]> => {
    try {
      if (!this.isValidAddress(walletAddress)) {
        return [null, Error("@walletAddress is not Solana address")];
      }
      if (!this.isValidAddress(tokenAddress)) {
        return [null, Error("@tokenAddress is not Solana address")];
      }

      const [balances, err] = await this.getTokenBalancesByOwner(
        walletAddress,
        listNodeProvider,
        [tokenAddress],
        timeout,
      );
      if (err) {
        return [null, err];
      }

      return [balances?.[tokenAddress] || "0", null];
    } catch (error: any) {
      logEveryWhere({
        message: `Solana getTokenBalance() error: ${error?.message}`,
      });
      return [null, error];
    }
  };

  async getTokenBalancesByOwner(
    walletAddress: string,
    listNodeProvider: string[],
    tokenAddresses: string[],
    timeout: number,
  ): Promise<[Record<string, string> | null, Error | null]> {
    try {
      if (!this.isValidAddress(walletAddress)) {
        return [null, Error("@walletAddress is not Solana address")];
      }

      const uniqueTokenAddresses = [...new Set(tokenAddresses)].filter((addr) =>
        this.isValidAddress(addr),
      );
      const balancesByMint = Object.fromEntries(
        uniqueTokenAddresses.map((addr) => [addr, "0"]),
      );
      if (!uniqueTokenAddresses.length) {
        return [balancesByMint, null];
      }

      const [provider, , err] = this.getNextProvider(listNodeProvider);
      if (err || !provider) {
        return [null, err];
      }

      const walletPublicKey = new PublicKey(walletAddress);
      const [tokenProgramAccounts, token2022Accounts] = await Promise.all([
        sendWithTimeout(
          provider.getParsedTokenAccountsByOwner(walletPublicKey, {
            programId: TOKEN_PROGRAM_ID,
          }),
          timeout,
        ),
        sendWithTimeout(
          provider.getParsedTokenAccountsByOwner(walletPublicKey, {
            programId: TOKEN_2022_PROGRAM_ID,
          }),
          timeout,
        ),
      ]);

      const parsedAccounts = [
        ...tokenProgramAccounts.value,
        ...token2022Accounts.value,
      ];

      const mintRawTotals = new Map<
        string,
        { amount: Big; decimals: number }
      >();

      parsedAccounts.forEach((accountInfo) => {
        const parsedData = accountInfo.account.data as ParsedAccountData;
        const parsedInfo = parsedData?.parsed?.info;
        const mint = parsedInfo?.mint;
        if (!mint || !this.isValidAddress(mint)) {
          return;
        }
        if (!uniqueTokenAddresses.includes(mint)) {
          return;
        }

        const tokenAmount = parsedInfo?.tokenAmount;
        const rawAmount: string = tokenAmount?.amount || "0";
        const decimals: number = Number(tokenAmount?.decimals || 0);

        const amountBig = new Big(rawAmount);
        const existing = mintRawTotals.get(mint);
        if (existing) {
          existing.amount = existing.amount.plus(amountBig);
        } else {
          mintRawTotals.set(mint, { amount: amountBig, decimals });
        }
      });

      mintRawTotals.forEach(({ amount, decimals }, mint) => {
        balancesByMint[mint] = amount.div(new Big(10).pow(decimals)).toString();
      });

      return [balancesByMint, null];
    } catch (error: any) {
      logEveryWhere({
        message: `Solana getTokenBalancesByOwner() error: ${error?.message}`,
      });
      return [null, error];
    }
  }

  transferToken = async (
    privateKey: string,
    recipientAddress: string,
    tokenType: string,
    tokenAddress: string,
    amount: string,
    listNodeEndpoint: string[],
    timeout: number,
    gasPrice: string,
    gasLimit: string,
  ): Promise<[string | null, string | null, Error | null]> => {
    try {
      if (!this.isValidAddress(recipientAddress)) {
        return [null, null, Error("@recipientAddress is not Solana address")];
      }

      const [provider, , err] = this.getNextProvider(listNodeEndpoint);
      if (err || !provider) {
        return [null, null, err];
      }

      const [sender, errSender] = getKeypairFromPrivateKey(privateKey);
      if (!sender || errSender) {
        return [null, null, errSender];
      }
      const recipient = new PublicKey(recipientAddress);

      const transaction = new Transaction();
      let extraUnitLimit = 0;
      if (tokenType === TOKEN_TYPE.NATIVE_TOKEN) {
        const amountToTransfer = new Big(amount)
          .mul(LAMPORTS_PER_SOL)
          .round(0, Big.roundDown);
        transaction.add(
          SystemProgram.transfer({
            fromPubkey: sender.publicKey,
            toPubkey: recipient,
            lamports: BigInt(amountToTransfer.toFixed()),
          }),
        );
      } else {
        const tokenPublicKey = new PublicKey(tokenAddress);
        const mintInfo = await provider.getAccountInfo(tokenPublicKey);
        const programId = mintInfo?.owner.equals(TOKEN_2022_PROGRAM_ID)
          ? TOKEN_2022_PROGRAM_ID
          : TOKEN_PROGRAM_ID;
        const [sourceTokenAccount, recipientTokenAccount] = await Promise.all(
          [sender.publicKey, recipient].map((owner) =>
            getAssociatedTokenAddress(tokenPublicKey, owner, false, programId),
          ),
        );

        const recipientInfo = await provider.getAccountInfo(
          recipientTokenAccount,
        );
        if (!recipientInfo) {
          extraUnitLimit = 60000;
          transaction.add(
            createAssociatedTokenAccountIdempotentInstruction(
              sender.publicKey,
              recipientTokenAccount,
              recipient,
              tokenPublicKey,
              programId,
            ),
          );
        }

        const tokenDecimal = await this.getTokenDecimal(tokenAddress, provider);
        const amountTransfer = new Big(amount)
          .mul(new Big(10).pow(tokenDecimal))
          .round(0, Big.roundDown);
        transaction.add(
          createTransferCheckedInstruction(
            sourceTokenAccount,
            tokenPublicKey,
            recipientTokenAccount,
            sender.publicKey,
            BigInt(amountTransfer.toFixed()),
            tokenDecimal,
            [],
            programId,
          ),
        );
      }

      let unitLimit = gasLimit ? Number(gasLimit) : 0;
      if (isNaN(unitLimit) || unitLimit < 0) {
        unitLimit = 0;
      }
      if (unitLimit) {
        const instruction = ComputeBudgetProgram.setComputeUnitLimit({
          units: unitLimit + extraUnitLimit,
        });
        transaction.add(instruction);
      }

      let microLamports = gasPrice ? Math.ceil(Number(gasPrice)) : 0;
      if (isNaN(microLamports) || microLamports < 0) {
        microLamports = 0;
      }
      if (microLamports) {
        const instruction = ComputeBudgetProgram.setComputeUnitPrice({
          microLamports,
        });
        transaction.add(instruction);
      }

      const walletAddress = sender.publicKey.toBase58();
      const { hash, error } = await sendSolanaTransaction({
        connection: provider,
        walletAddress,
        name: "Transfer token",
        shouldWait: true,
        timeout,
        sign: async () => {
          const { blockhash, lastValidBlockHeight } =
            await provider.getLatestBlockhash();
          transaction.recentBlockhash = blockhash;
          transaction.sign(sender);
          return {
            transactionBinary: transaction.serialize(),
            lastValidBlockHeight,
          };
        },
      });
      return [hash, walletAddress, error];
    } catch (err: any) {
      logEveryWhere({
        message: `Solana transferToken() error: ${err?.message}`,
      });
      return [null, null, err];
    }
  };

  getPriorityFee = async (
    listNodeEndpoint: string[],
    accounts: string[],
  ): Promise<[number | null, Error | null]> => {
    try {
      const [provider, , err] = this.getNextProvider(listNodeEndpoint);
      if (err || !provider) {
        return [null, err];
      }

      let listFee = await provider.getRecentPrioritizationFees({
        lockedWritableAccounts:
          accounts?.length > 0
            ? accounts?.map((account) => new PublicKey(account))
            : undefined,
      });
      listFee = _.orderBy(listFee, ["prioritizationFee"], ["desc"]);
      listFee = listFee?.filter((fee) => fee?.prioritizationFee > 0);
      const nonZeroFees = listFee?.map((fee) => fee?.prioritizationFee);

      let medianFee = 0;
      if (nonZeroFees.length > 0) {
        const midIndex = Math.floor(nonZeroFees.length / 2);
        if (listFee.length % 2 !== 0) {
          medianFee = nonZeroFees[midIndex];
        } else {
          medianFee = (nonZeroFees[midIndex - 1] + nonZeroFees[midIndex]) / 2;
        }
      }
      return [Math.ceil(medianFee), null];
    } catch (err: any) {
      logEveryWhere({ message: `getPriorityFee() error: ${err?.message}` });
      return [null, err];
    }
  };
}
