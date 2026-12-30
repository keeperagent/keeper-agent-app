import { ethers } from "ethers";
import AsyncLock from "async-lock";
import { logEveryWhere, sleep } from "@/electron/service/util";
import { EVMProvider } from "@/electron/simulator/category/onchain/evm";
import { sendWithTimeout } from "@/electron/simulator/util";
import { ISnipeContractInput, ISnipeContractResult } from "@/electron/type";
import {
  SNIPE_CONTRACT_CONTRACT_ADDRESS,
  SNIPE_CONTRACT_TX_HASH,
  SNIPE_CONTRACT_LOG_INDEX,
  SNIPE_CONTRACT_BLOCK_NUMBER,
  CONTRACT_SNIPER_MODE,
} from "@/electron/constant";

const NODE_TIMEOUT = 10_000;
const RETRY_DELAY_MS = 1_000; // after an error of the endpoint
const MIN_WAIT_MS = 200;
const MAX_WAITING_EVENT = 1_000;

// @ContractSniper extract Event and push to @results, other service will read result from @results
class ContractSniper {
  private results: ISnipeContractResult[];
  private evmProvider: EVMProvider;
  private latestBlock: number;
  private currentBlock: number;
  private fromBlock: number;
  private toBlock: number;
  private confirmationBlock: number;
  private maxEventAge: number; // in seconds, 0: keep all events
  private isOldestTaken = false; // a profile of this round already has it
  private contractAddress: string;
  private eventAbi: string;
  private listNodeEndpoint: string[];
  private profileMode: CONTRACT_SNIPER_MODE;
  private blockStep: number;
  private blockTime: number;
  private listVariable: string[];
  private shouldStop: boolean;
  isRunning: boolean;
  isFinished = false; // it read all blocks up to @toBlock

  private lock: AsyncLock;
  private lockKey: string;

  constructor(input: ISnipeContractInput) {
    this.results = [];
    this.evmProvider = new EVMProvider();
    this.latestBlock = 0;
    this.currentBlock = 0;
    this.contractAddress = input.contractAddress;
    this.eventAbi = input.eventAbi;
    this.listNodeEndpoint = input.listNodeEndpoint;
    this.profileMode = input.profileMode;
    this.fromBlock = input.fromBlock || 0;
    this.toBlock = input.toBlock || 0;
    this.blockStep = input.blockStep || 1;
    this.confirmationBlock = input.confirmationBlock || 0;
    this.maxEventAge = input.maxEventAge || 0;
    this.blockTime = 0;
    this.listVariable = input.listVariable;
    this.shouldStop = false;
    this.isRunning = false;
    this.lock = new AsyncLock();
    this.lockKey = "ContractSniper";
  }

  // clear 1 old event
  clearOldestEvent = async () => {
    await this.lock.acquire(this.lockKey, () => {
      if (this.profileMode === CONTRACT_SNIPER_MODE.ONE_EVENT_ALL_PROFILE) {
        const removedOldResult = this.results.shift();
        this.isOldestTaken = false;
        logEveryWhere({
          message: `Contract sniper removedOldResult: ${JSON.stringify(removedOldResult)}`,
        });
      }
    });
  };

  getSampleResult = (size: number): [ISnipeContractResult[], number] => {
    const totalData = this.results?.length;
    if (totalData <= size) {
      return [this.results, totalData];
    }

    return [this.results.slice(totalData - size), totalData];
  };

  getOldestResult = async (): Promise<ISnipeContractResult | null> => {
    return await this.lock.acquire(this.lockKey, () => {
      this.removeOldEvents();
      if (this.results?.length === 0) {
        return null;
      }

      if (this.profileMode === CONTRACT_SNIPER_MODE.ONE_EVENT_ONE_PROFILE) {
        const oldestEvent = this.results.shift();
        return oldestEvent || null;
      }
      this.isOldestTaken = true;
      return this.results[0];
    });
  };

  private removeOldEvents = () => {
    if (!this.maxEventAge) {
      return;
    }
    const newestBlock = this.latestBlock - this.confirmationBlock;
    this.results = this.results.filter((event, index) => {
      if (index === 0 && this.isOldestTaken) {
        return true;
      }
      const age =
        (newestBlock - Number(event[SNIPE_CONTRACT_BLOCK_NUMBER])) *
        this.blockTime;
      return age <= this.maxEventAge;
    });
  };

  start = async () => {
    this.isRunning = true;
    this.shouldStop = false;
    this.cronLastestBlock();

    this.currentBlock = this.fromBlock;
    while (!this.shouldStop) {
      const blockTime = await this.getBlockTime();
      const waitTime = Math.max((blockTime / 3) * 1000, MIN_WAIT_MS);
      this.removeOldEvents();
      // Enough events wait for a profile: read the next blocks later.
      // Nothing is lost, it goes on from the same block
      if (this.results.length >= MAX_WAITING_EVENT) {
        await sleep(waitTime);
        continue;
      }
      if (!this.latestBlock) {
        await sleep(MIN_WAIT_MS); // cronLastestBlock() did not get it yet
        continue;
      }
      if (this.currentBlock === 0) {
        this.currentBlock = this.latestBlock;
      }

      const maxBlockNumber = this.latestBlock - this.confirmationBlock;
      if (this.currentBlock > maxBlockNumber) {
        await sleep(waitTime);
        continue;
      }

      // both ends are read: from block 100 with step 5 is 100 to 104
      let toBlock = this.currentBlock + this.blockStep - 1;
      if (!this.shouldCatchUpLatestBlock() && toBlock > this.toBlock) {
        toBlock = this.toBlock;
      }

      if (toBlock > maxBlockNumber) {
        toBlock = maxBlockNumber;
      }

      const err = await this.monitorBlock(this.currentBlock, toBlock);
      if (err) {
        await sleep(RETRY_DELAY_MS);
        continue; // the same blocks again, or their events are lost
      }
      if (!this.shouldCatchUpLatestBlock() && toBlock === this.toBlock) {
        this.isFinished = true;
        this.shouldStop = true; // also ends cronLastestBlock()
        break;
      }
      this.currentBlock = toBlock + 1;
    }
    this.isRunning = false;
  };

  stop = () => {
    logEveryWhere({ message: "Contract sniper stopped" });
    this.isRunning = false;
    this.shouldStop = true;
    this.results = [];
  };

  private getBlockTime = async (): Promise<number> => {
    while (!this.shouldStop) {
      try {
        if (this.blockTime !== 0) {
          return this.blockTime;
        }

        const [provider] = this.evmProvider.getNextProvider(
          this.listNodeEndpoint,
        );
        if (!provider) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }

        const latestBlockNumber = await provider.getBlockNumber();
        const latestBlock = await provider.getBlock(latestBlockNumber);

        const batchSize = 100;
        const previousBlock = await provider.getBlock(
          latestBlockNumber - batchSize,
        );
        const timeDifference = latestBlock.timestamp - previousBlock.timestamp;
        const estimatedBlockTime = timeDifference / batchSize;
        this.blockTime = estimatedBlockTime;
        break;
      } catch (err: any) {
        logEveryWhere({ message: `getBlockTime() error: ${err?.message}` });
        await sleep(RETRY_DELAY_MS);
      }
    }

    return this.blockTime;
  };

  private shouldCatchUpLatestBlock(): boolean {
    return this.toBlock === 0;
  }

  private getLastestBlockNumber = async (): Promise<number> => {
    let blockNumber = 0;

    while (!this.shouldStop) {
      try {
        const [provider] = this.evmProvider.getNextProvider(
          this.listNodeEndpoint,
        );
        if (!provider) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        const blockNumberPromise = provider.getBlockNumber();
        blockNumber = await sendWithTimeout(blockNumberPromise, NODE_TIMEOUT);
        break;
      } catch (err: any) {
        logEveryWhere({
          message: `getLatestBlockNumber() error: ${err?.message}`,
        });
        await sleep(RETRY_DELAY_MS);
      }
    }

    return blockNumber;
  };

  private cronLastestBlock = async () => {
    while (!this.shouldStop) {
      this.latestBlock = await this.getLastestBlockNumber();
      if (!this.latestBlock) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }

      const blockTime = await this.getBlockTime();
      await sleep(Math.max((blockTime / 3) * 1000, MIN_WAIT_MS));
    }
  };

  private monitorBlock = async (
    fromBlock: number,
    toBlock: number,
  ): Promise<Error | null> => {
    try {
      const [provider, , errProvider] = this.evmProvider.getNextProvider(
        this.listNodeEndpoint,
      );
      if (!provider) {
        return Error("can not get provider " + errProvider?.message);
      }

      const iface = new ethers.utils.Interface([this.eventAbi]);
      const topicHash = iface.getEventTopic(Object.keys(iface.events)[0]);
      let filter: ethers.providers.Filter = {
        fromBlock: fromBlock,
        toBlock: toBlock,
        topics: [topicHash],
      };
      if (this.contractAddress !== "") {
        filter = {
          ...filter,
          address: this.contractAddress,
        };
      }

      const listLogs: ethers.providers.Log[] = await sendWithTimeout(
        provider.getLogs(filter),
        NODE_TIMEOUT * 3,
      );
      if (this.shouldStop) {
        return null;
      }
      const events = (listLogs || []).map((log) => ({
        detail: this.parseLog(iface, log),
        txHash: log.transactionHash,
        contractAddress: log.address?.toLowerCase(),
        logIndex: log.logIndex,
        blockNumber: log.blockNumber,
      }));
      if (events.length > 0) {
        logEveryWhere({
          message: `Monitor fromBlock ${fromBlock}, toBlock ${toBlock}, contract: ${this.contractAddress}, total event: ${events.length}`,
        });
      }

      events.forEach((event) => {
        if (!event.detail) {
          return;
        }
        const result: any = {};
        this.listVariable?.forEach((variable, index) => {
          result[variable] = event?.detail?.args?.[index]?.toString();
        });
        result[SNIPE_CONTRACT_BLOCK_NUMBER] = event.blockNumber;
        result[SNIPE_CONTRACT_TX_HASH] = event.txHash;
        result[SNIPE_CONTRACT_LOG_INDEX] = event.logIndex;
        result[SNIPE_CONTRACT_CONTRACT_ADDRESS] = event?.contractAddress;

        this.results.push(result);
      });

      return null;
    } catch (err: any) {
      logEveryWhere({ message: `monitorBlocks() error: ${err?.message}` });
      return err;
    }
  };

  // another contract can have the same event with other indexed fields: that log cannot be read
  private parseLog = (
    iface: ethers.utils.Interface,
    log: ethers.providers.Log,
  ): ethers.utils.LogDescription | null => {
    try {
      return iface.parseLog(log);
    } catch {
      return null;
    }
  };
}

export { ContractSniper };
