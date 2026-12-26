import { Executor } from "./simulator/workflow/executor";
import { RandomOnOff } from "./simulator/category/randomOnOff";
import { EVMProvider } from "./simulator/category/onchain/evm";
import { AptosProvider } from "./simulator/category/onchain/aptos";
import { SuiProvider } from "./simulator/category/onchain/sui";
import { SolanaProvider } from "./simulator/category/onchain/solana";
import { UniswapMultichain } from "./simulator/category/onchain/uniswap";
import { PancakeswapMultichain } from "./simulator/category/onchain/pancakeswap";
import { ThreadManager } from "./simulator/workflowRunner/threadManager";
import { EVMContractSnipperManager } from "./simulator/category/onchain/evmContractSniper";
import { SwapOnCetusManager } from "./simulator/category/onchain/cetus";
import { PriceCheckingManager } from "./simulator/category/pricing/priceChecking";
import { MarketcapCheckingManager } from "./simulator/category/pricing/marketcapChecking";
import { KyberswapManager } from "./simulator/category/onchain/kyberswap";
import { SwapOnJupiterManager } from "./simulator/category/onchain/jupiter";
import { Pumpfun } from "./simulator/category/onchain/pumpfun";
import { TelegramSniperManager } from "./simulator/category/social/telegramSniper";
import { RunResources } from "./simulator/workflow/runResources";

const getNewThreadManager = (
  runId: string,
  resources: RunResources,
  evmContractSnipperManager = new EVMContractSnipperManager(resources),
  isOpenedByUser = false,
): ThreadManager => {
  return new ThreadManager({
    runId,
    resources,
    evmContractSnipperManager,
    isOpenedByUser,
  });
};

let evmProvider: EVMProvider | null = null;
const getEVMProvider = (): EVMProvider => {
  if (evmProvider !== null) {
    return evmProvider;
  }
  evmProvider = new EVMProvider();
  return evmProvider;
};

let aptosProvider: AptosProvider | null = null;
const getAptosProvider = (): AptosProvider => {
  if (aptosProvider !== null) {
    return aptosProvider;
  }
  aptosProvider = new AptosProvider();
  return aptosProvider;
};

let suiProvider: SuiProvider | null = null;
const getSuiProvider = (): SuiProvider => {
  if (suiProvider !== null) {
    return suiProvider;
  }

  suiProvider = new SuiProvider();
  return suiProvider;
};

let solanaProvider: SolanaProvider | null = null;
const getSolanaProvider = (): SolanaProvider => {
  if (solanaProvider !== null) {
    return solanaProvider;
  }
  solanaProvider = new SolanaProvider();
  return solanaProvider;
};

const getNewExecutor = (runId: string, resources: RunResources): Executor => {
  const evmProvider = getEVMProvider();
  const aptosProvider = getAptosProvider();
  const suiProvider = getSuiProvider();
  const solanaProvider = getSolanaProvider();
  const uniswapMultichain = new UniswapMultichain();
  const pancakeswapMultichain = new PancakeswapMultichain();
  const kyberswapManager = new KyberswapManager();

  const jupiterManager = new SwapOnJupiterManager();
  const cetusManager = new SwapOnCetusManager();
  const evmContractSnipperManager = new EVMContractSnipperManager(resources);
  const threadManager = getNewThreadManager(
    runId,
    resources,
    evmContractSnipperManager,
  );
  const pumpfun = new Pumpfun();

  const executor = new Executor({
    threadManager,
    evmProvider,
    aptosProvider,
    suiProvider,
    solanaProvider,
    uniswapMultichain,
    pancakeswapMultichain,
    kyberswapManager,

    jupiterManager,
    cetusManager,
    randomOnOff: new RandomOnOff(),
    evmContractSnipperManager,
    telegramSniperManager: new TelegramSniperManager(resources),
    priceCheckingManager: new PriceCheckingManager(resources),
    marketcapCheckingManager: new MarketcapCheckingManager(resources),
    pumpfun,
  });
  return executor;
};

export {
  getNewExecutor,
  getNewThreadManager,
  getSuiProvider,
  getSolanaProvider,
};
