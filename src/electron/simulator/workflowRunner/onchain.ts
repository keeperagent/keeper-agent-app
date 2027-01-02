import _ from "lodash";
import {
  IApproveRevokeEVMNodeConfig,
  ICheckMarketcapNodeConfig,
  ICheckTokenPriceNodeConfig,
  IConvertTokenAmountNodeConfig,
  IEVMReadFromContractNodeConfig,
  IEVMSnipeContractNodeConfig,
  IEVMWriteContractNodeConfig,
  IExecuteTransactionNodeConfig,
  IFlowProfile,
  IGenerateVanityAddressNodeConfig,
  IGetGasPriceNodeConfig,
  IGetPriorityFeeNodeConfig,
  IGetTokenPriceNodeConfig,
  IGetWalletBalanceNodeConfig,
  ISelectChainNodeConfig,
  ISelectTokenNodeConfig,
  ISnipeContractInput,
  ISnipeContractResult,
  ITransactionConfigEVM,
  ITransferTokenNodeConfig,
} from "@/electron/type";
import {
  getActualValue,
  getSecretValue,
  saveSecret,
  sleep,
  buildAxiosProxy,
} from "@/electron/simulator/util";
import {
  getNodeContext,
  runInBackground,
  runOutsideNode,
  throwIfNodeStopped,
} from "@/electron/simulator/nodeContext";
import {
  getNodeEndpoints,
  getTimeout,
  saveVariable,
  saveVariables,
} from "./nodeHelper";
import { ThreadManager } from "./threadManager";
import { EVMProvider } from "@/electron/simulator/category/onchain/evm";
import { AptosProvider } from "@/electron/simulator/category/onchain/aptos";
import { SuiProvider } from "@/electron/simulator/category/onchain/sui";
import { SolanaProvider } from "@/electron/simulator/category/onchain/solana";
import {
  BOOLEAN_RESULT,
  CHAIN_TYPE,
  CURRENT_TOKEN_MARKETCAP,
  CURRENT_TOKEN_PRICE,
  WORKFLOW_TYPE,
  SELECT_CHAIN_OUTPUT,
  SELECT_TOKEN_OUTPUT,
  TOKEN_TYPE,
  WALLET_ACTIVITY_ACTION_TYPE,
  WALLET_ACTIVITY_SOURCE,
  MAP_CHAIN_KEY_TO_NATIVE_SYMBOL,
  getEvmChainKeyFromChainId,
} from "@/electron/constant";
import { recordActivity } from "@/electron/service/walletActivity";
import { sharedPricing } from "@/electron/simulator/category/pricing";
import { logEveryWhere } from "@/electron/service/util";
import {
  ICheckTokenPriceCondition,
  ICheckTokenPriceInput,
  PriceCheckingManager,
} from "@/electron/simulator/category/pricing/priceChecking";
import {
  ICheckMarketcapCondition,
  ICheckMarketcapInput,
  MarketcapCheckingManager,
} from "@/electron/simulator/category/pricing/marketcapChecking";
import { EvmTransactionExecutor } from "@/electron/simulator/category/onchain/evmExecuteTransaction";
import { SolanaTransactionExecutor } from "@/electron/simulator/category/onchain/solanaExecuteTransaction";
import { EVMContractSnipperManager } from "@/electron/simulator/category/onchain/evmContractSniper";
import { ContractSniper } from "@/electron/simulator/category/onchain/evmContractSniper/contractSniper";
import { buildEventAbi } from "@/electron/simulator/category/onchain/evmContractSniper/eventAbi";
import { SolanaVanityAddress } from "@/electron/simulator/category/onchain/vanityAddress/solanaVanityAddress";
import { WorkflowRunnerArgs, NodeHandler } from "./index";

export class OnChainWorkflow {
  threadManager: ThreadManager;
  private evmProvider: EVMProvider;
  private aptosProvider: AptosProvider;
  private suiProvider: SuiProvider;
  private solanaProvider: SolanaProvider;
  private evmTransactionExecutor: EvmTransactionExecutor;
  private solanaTransactionExecutor: SolanaTransactionExecutor;
  private evmContractSnipperManager: EVMContractSnipperManager;
  private priceCheckingManager: PriceCheckingManager;
  private marketcapCheckingManager: MarketcapCheckingManager;

  constructor({
    threadManager,
    evmProvider,
    aptosProvider,
    suiProvider,
    solanaProvider,
    evmContractSnipperManager,
    priceCheckingManager,
    marketcapCheckingManager,
  }: WorkflowRunnerArgs) {
    this.threadManager = threadManager;
    this.evmProvider = evmProvider;
    this.aptosProvider = aptosProvider;
    this.suiProvider = suiProvider;
    this.solanaProvider = solanaProvider;
    this.evmContractSnipperManager = evmContractSnipperManager;
    this.priceCheckingManager = priceCheckingManager;
    this.marketcapCheckingManager = marketcapCheckingManager;
    this.evmTransactionExecutor = new EvmTransactionExecutor();
    this.solanaTransactionExecutor = new SolanaTransactionExecutor(
      solanaProvider,
    );
  }

  private getProvider = (
    chainType?: string,
  ): EVMProvider | SolanaProvider | AptosProvider | SuiProvider => {
    if (chainType === CHAIN_TYPE.EVM) {
      return this.evmProvider;
    }
    if (chainType === CHAIN_TYPE.SOLANA) {
      return this.solanaProvider;
    }
    if (chainType === CHAIN_TYPE.APTOS) {
      return this.aptosProvider;
    }
    if (chainType === CHAIN_TYPE.SUI) {
      return this.suiProvider;
    }
    throw Error("can not find provider");
  };

  getWalletBalance: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IGetWalletBalanceNodeConfig>({
      flowProfile,
      taskName: "getWalletBalance",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const { tokenType = "" } = config;
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );

        const tokenAddress = getActualValue(
          config?.tokenAddress || "",
          listVariable,
        );
        const walletAddress = getActualValue(
          config?.walletAddress || "",
          listVariable,
        );

        const timeout = getTimeout(config);

        const balanceProvider = this.getProvider(config?.chainType);

        const [balance, err] = await balanceProvider.getWalletBalance(
          listNodeProvider,
          tokenType,
          walletAddress,
          tokenAddress,
          timeout,
        );

        if (err) {
          throw err;
        }
        if (balance === null) {
          throw Error("can not get balance");
        }
        return saveVariable(flowProfile, config?.variable, balance);
      },
    });

  convertTokenAmount: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IConvertTokenAmountNodeConfig>({
      flowProfile,
      taskName: "convertTokenAmount",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const { tokenType = "" } = config;
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );

        const tokenAddress = getActualValue(
          config?.tokenAddress || "",
          listVariable,
        );
        const rawAmount = getActualValue(config?.rawAmount || "", listVariable);

        const convertAmountProvider = this.getProvider(config?.chainType);

        const [tokenAmount, err] =
          await convertAmountProvider.convertTokenAmount(
            listNodeProvider,
            tokenType,
            tokenAddress,
            rawAmount,
          );
        if (err) {
          throw err;
        }

        if (tokenAmount === null) {
          throw Error("can not convert token amount");
        }

        return saveVariable(flowProfile, config?.variable, tokenAmount);
      },
    });

  selectToken: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ISelectTokenNodeConfig>({
      flowProfile,
      taskName: "selectToken",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );

        const walletAddress = getActualValue(
          config?.walletAddress || "",
          listVariable,
        );
        const [tokenOption, err1] = await this.evmProvider.selectToken(
          walletAddress,
          config?.listOption || [],
          listNodeProvider,
          getTimeout(config),
        );
        if (err1 !== null) {
          throw err1;
        }

        return saveVariables(flowProfile, {
          [SELECT_TOKEN_OUTPUT.SELECTED_TOKEN_NAME]:
            tokenOption?.tokenName || "",
          [SELECT_TOKEN_OUTPUT.SELECTED_TOKEN_ADDRESS]:
            tokenOption?.tokenAddress || "",
        });
      },
    });

  selectChain: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ISelectChainNodeConfig>({
      flowProfile,
      taskName: "selectChain",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const mapListNodeProvider = new Map<number, string[]>();
        const listChainOption = config?.listOption || [];

        for (const chainOption of listChainOption) {
          const nodeEndpointGroupId = chainOption.nodeEndpointGroupId || 0;
          if (!mapListNodeProvider.has(nodeEndpointGroupId)) {
            const listNodeProvider =
              await getNodeEndpoints(nodeEndpointGroupId);
            mapListNodeProvider.set(nodeEndpointGroupId, listNodeProvider);
          }
        }

        const walletAddress = getActualValue(
          config?.walletAddress || "",
          listVariable,
        );

        const [chainOption, err1] = await this.evmProvider.selectChain(
          walletAddress,
          listChainOption,
          mapListNodeProvider,
          getTimeout(config),
        );
        if (err1 !== null) {
          throw err1;
        }

        return saveVariables(flowProfile, {
          [SELECT_CHAIN_OUTPUT.SELECTED_CHAIN_NAME]:
            chainOption?.chainName || "",
          [SELECT_CHAIN_OUTPUT.SELECTED_CHAIN_TOKEN_ADDRESS]:
            chainOption?.tokenAddress || "",
          [SELECT_CHAIN_OUTPUT.SELECTED_CHAIN_TOKEN_NAME]:
            chainOption?.tokenName || "",
        });
      },
    });

  getGasPrice: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IGetGasPriceNodeConfig>({
      flowProfile,
      taskName: "getGasPrice",
      withoutBrowser: true,
      taskFn: async (_page, config) => {
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );

        const gasProvider = this.getProvider(config?.chainType);
        if (gasProvider instanceof SolanaProvider) {
          throw Error("can not find provider");
        }

        const [gasPrice, err1] = await gasProvider.getGasPrice(
          listNodeProvider,
          getTimeout(config),
        );
        if (err1 !== null) {
          throw err1;
        }

        return saveVariable(flowProfile, config?.variable, gasPrice);
      },
    });

  getPriorityFee: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IGetPriorityFeeNodeConfig>({
      flowProfile,
      taskName: "getPriorityFee",
      withoutBrowser: true,
      taskFn: async (_page, config) => {
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );

        const listAccount = config?.accounts
          ?.split(",")
          ?.map((account) => account?.trim())
          ?.filter((account) => Boolean(account));
        const [priorityFee, err1] = await this.solanaProvider.getPriorityFee(
          listNodeProvider,
          listAccount || [],
        );
        if (err1 !== null) {
          throw err1;
        }

        return saveVariable(flowProfile, config?.variable, priorityFee);
      },
    });

  generateVanityAddress: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IGenerateVanityAddressNodeConfig>({
      flowProfile,
      taskName: "generateVanityAddress",
      withoutBrowser: true,
      taskFn: async (_page, config) => {
        const solanaVanityAddress = new SolanaVanityAddress();
        throwIfNodeStopped(); // a late node must not start a search that nothing stops
        getNodeContext()?.signal.addEventListener(
          "abort",
          solanaVanityAddress.stop,
        );
        const [address, privateKey, err] =
          await solanaVanityAddress.generateVanityAddress(
            config?.prefix || "",
            config?.suffix || "",
            getTimeout(config),
          );
        if (err) {
          throw err;
        }
        throwIfNodeStopped();

        saveSecret(config?.variableToSavePrivateKey, privateKey);
        return saveVariable(
          flowProfile,
          config?.variableToSaveAddress,
          address,
        );
      },
    });

  transferToken: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ITransferTokenNodeConfig>({
      flowProfile,
      taskName: "transferToken",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const { tokenType = "" } = config;
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );

        const privateKey = getSecretValue(
          config?.privateKey || "",
          listVariable,
        );
        const toAddress = getActualValue(config?.toAddress || "", listVariable);
        const tokenAddress = getActualValue(
          config?.tokenAddress || "",
          listVariable,
        );
        const amount = getActualValue(config?.amount || "", listVariable);
        const gasPrice = getActualValue(config?.gasPrice || "", listVariable);
        const gasLimit = getActualValue(config?.gasLimit || "", listVariable);

        const transferProvider = this.getProvider(config?.chainType);

        const timeout = getTimeout(config);
        const [txHash, walletAddress, error] =
          await transferProvider.transferToken(
            privateKey,
            toAddress,
            tokenType,
            tokenAddress,
            amount,
            listNodeProvider,
            timeout,
            gasPrice,
            gasLimit,
          );

        if (error) {
          throw error;
        }

        logEveryWhere({
          campaignId: flowProfile.campaignConfig?.campaignId,
          workflowId: flowProfile.campaignConfig?.workflowId,
          message: `transferToken() for wallet ${walletAddress}, transaction hash: ${txHash}`,
        });

        if (txHash && walletAddress) {
          runInBackground("recordTransferActivity()", () =>
            this.recordTransferActivity({
              config,
              tokenType,
              tokenAddress,
              listNodeProvider,
              txHash,
              walletAddress,
              toAddress,
              amount,
              flowProfile,
            }),
          );
        }

        return saveVariable(flowProfile, config?.variable, txHash);
      },
    });

  private recordTransferActivity = async ({
    config,
    tokenType,
    tokenAddress,
    listNodeProvider,
    txHash,
    walletAddress,
    toAddress,
    amount,
    flowProfile,
  }: {
    config: ITransferTokenNodeConfig;
    tokenType: string;
    tokenAddress: string;
    listNodeProvider: string[];
    txHash: string;
    walletAddress: string;
    toAddress: string;
    amount: string;
    flowProfile: IFlowProfile;
  }): Promise<void> => {
    const isNative = tokenType === TOKEN_TYPE.NATIVE_TOKEN;
    let chain: string | undefined;
    let tokenSymbol: string | undefined;

    if (config?.chainType === CHAIN_TYPE.SOLANA) {
      chain = "solana";
      if (!isNative) {
        const [connection] =
          this.solanaProvider.getNextProvider(listNodeProvider);
        if (connection) {
          tokenSymbol = await this.solanaProvider.getTokenSymbol(
            tokenAddress,
            connection,
          );
        }
      }
    } else if (config?.chainType === CHAIN_TYPE.EVM) {
      const [provider] = this.evmProvider.getNextProvider(listNodeProvider);
      if (provider) {
        const network = await provider.getNetwork();
        chain = getEvmChainKeyFromChainId(network.chainId);
      }
      if (!isNative && chain) {
        const [tokenContract] = await this.evmProvider.getTokenContract(
          listNodeProvider,
          tokenAddress,
        );
        tokenSymbol = tokenContract?.symbol;
      }
    } else if (config?.chainType === CHAIN_TYPE.APTOS) {
      chain = "aptos";
      if (!isNative) {
        const [provider] = this.aptosProvider.getNextProvider(listNodeProvider);
        if (provider) {
          tokenSymbol = await this.aptosProvider.getTokenSymbol(
            tokenAddress,
            provider,
          );
        }
      }
    } else if (config?.chainType === CHAIN_TYPE.SUI) {
      chain = "sui";
      if (!isNative) {
        const [provider] = this.suiProvider.getNextProvider(listNodeProvider);
        if (provider) {
          tokenSymbol = await this.suiProvider.getTokenSymbol(
            tokenAddress,
            provider,
          );
        }
      }
    }

    if (!chain) {
      return;
    }

    if (!tokenSymbol && isNative) {
      tokenSymbol = MAP_CHAIN_KEY_TO_NATIVE_SYMBOL[chain];
    }

    await recordActivity(
      {
        walletId: flowProfile.profile?.walletId,
        walletGroupId: flowProfile.profile?.walletGroupId,
        walletAddress,
        chain,
        txHash,
        actionType: WALLET_ACTIVITY_ACTION_TYPE.TRANSFER,
        source: WALLET_ACTIVITY_SOURCE.WORKFLOW,
        receiverAddress: toAddress,
        token0Address: isNative ? undefined : tokenAddress,
        token0Symbol: tokenSymbol,
        token0Amount: amount,
      },
      { isToken0Native: isNative },
    );
  };

  approveRevokeTokenEVM: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IApproveRevokeEVMNodeConfig>({
      flowProfile,
      taskName: "approveRevokeTokenEVM",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );

        const privateKey = getSecretValue(
          config?.privateKey || "",
          listVariable,
        );
        const spenderAddress = getActualValue(
          config?.spenderAddress || "",
          listVariable,
        );
        const tokenAddress = getActualValue(
          config?.tokenAddress || "",
          listVariable,
        );
        const amount = getActualValue(config?.amount || "", listVariable);
        const gasPrice = getActualValue(config?.gasPrice || "", listVariable);

        const [txHash, err] = await this.evmProvider?.approveToken(
          privateKey,
          spenderAddress,
          tokenAddress,
          amount,
          Boolean(config?.isUnlimitedAmount),
          Boolean(config?.isRevoke),
          listNodeProvider,
          getTimeout(config),
          gasPrice,
        );
        if (err) {
          throw err;
        }

        return saveVariable(flowProfile, config?.variable, txHash);
      },
    });

  executeTransaction: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IExecuteTransactionNodeConfig>({
      flowProfile,
      taskName: "executeTransaction",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );

        const privateKey = getSecretValue(
          config?.privateKey || "",
          listVariable,
        );
        const gasPrice = getActualValue(config?.gasPrice || "", listVariable);
        const gasLimit = getActualValue(config?.gasLimit || "", listVariable);
        const transactionData = getActualValue(
          config?.transactionData || "",
          listVariable,
        );
        const toAddress = getActualValue(config?.toAddress || "", listVariable);
        const transactionValue = getActualValue(
          config?.transactionValue || "",
          listVariable,
        );
        const timeout = getTimeout(config);

        const resolvedConfig: IExecuteTransactionNodeConfig = {
          ...config,
          gasPrice,
          gasLimit,
          transactionData,
          toAddress,
          transactionValue,
        };

        let txHash = null;
        let err = null;

        if (config.chainType === CHAIN_TYPE.SOLANA) {
          [txHash, err] =
            await this.solanaTransactionExecutor.executeTransaction(
              resolvedConfig,
              privateKey,
              listNodeProvider,
              timeout,
            );
        } else {
          [txHash, err] =
            await this.evmTransactionExecutor.executeSingleTransaction(
              resolvedConfig,
              listNodeProvider,
              privateKey,
              timeout,
            );
        }

        if (err) {
          throw err;
        }

        return saveVariable(flowProfile, config?.variable, txHash);
      },
    });

  getTokenPrice: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IGetTokenPriceNodeConfig>({
      flowProfile,
      taskName: "getTokenPrice",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const coingeckoId = getActualValue(
          config?.coingeckoId || "",
          listVariable,
        );
        const tokenAddress = getActualValue(
          config?.tokenAddress || "",
          listVariable,
        );

        const proxy = buildAxiosProxy(
          flowProfile.profile?.proxy,
          Boolean(flowProfile.campaignConfig?.isUseProxy),
        );
        const [price, err] = await sharedPricing.getTokenPrice(
          {
            ...config,
            coingeckoId,
            tokenAddress,
          },
          proxy,
        );
        if (err) {
          throw err;
        }
        if (!price) {
          throw new Error("Token price not found");
        }

        return saveVariable(flowProfile, config?.variable, price);
      },
    });

  checkTokenPrice: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ICheckTokenPriceNodeConfig>({
      flowProfile,
      taskName: "checkTokenPrice",
      withoutBrowser: true,
      taskFn: async (_page, config) => {
        const checkTokenPriceProxy = buildAxiosProxy(
          flowProfile.profile?.proxy,
          Boolean(flowProfile.campaignConfig?.isUseProxy),
        );
        const input: ICheckTokenPriceInput = {
          dataSource: config?.dataSource || "",
          tokenAddress: config?.tokenAddress || "",
          coingeckoId: config?.coingeckoId || "",
          chainId: config?.chainId || 0,
          apiTimeout: config?.timeout || 0,
          poolInterval: config.poolInterval || 0,
          timeFrame: config?.timeFrame || 0,
          proxy: checkTokenPriceProxy,
        };
        const priceChecking = this.priceCheckingManager.getPriceChecking(input);
        runOutsideNode(priceChecking.start);
        const condition: ICheckTokenPriceCondition = {
          compareCondition: config?.compareCondition || "",
          compareValue: config?.compareValue || 0,
        };
        const [isConditionSuccess, currentPrice, err] =
          priceChecking.checkPrice(condition);
        if (err) {
          throw err;
        }

        return saveVariables(flowProfile, {
          [config?.variable || ""]: isConditionSuccess
            ? BOOLEAN_RESULT.TRUE
            : BOOLEAN_RESULT.FALSE,
          [CURRENT_TOKEN_PRICE]: currentPrice,
        });
      },
    });

  checkMarketcap: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ICheckMarketcapNodeConfig>({
      flowProfile,
      taskName: "checkMarketcap",
      withoutBrowser: true,
      taskFn: async (_page, config) => {
        const checkMarketcapProxy = buildAxiosProxy(
          flowProfile.profile?.proxy,
          Boolean(flowProfile.campaignConfig?.isUseProxy),
        );
        const input: ICheckMarketcapInput = {
          dataSource: config?.dataSource || "",
          tokenAddress: config?.tokenAddress || "",
          coingeckoId: config?.coingeckoId || "",
          chainId: config?.chainId || 0,
          apiTimeout: config?.timeout || 0,
          poolInterval: config.poolInterval || 0,
          timeFrame: config?.timeFrame || 0,
          proxy: checkMarketcapProxy,
        };
        const marketcapChecking =
          this.marketcapCheckingManager.getMarketcapChecking(input);
        runOutsideNode(marketcapChecking.start);
        const condition: ICheckMarketcapCondition = {
          compareCondition: config?.compareCondition || "",
          compareValue: config?.compareValue || 0,
        };
        const [isConditionSuccess, priceAndMarketcap, err] =
          marketcapChecking.checkMarketcap(condition);
        if (err) {
          throw err;
        }

        return saveVariables(flowProfile, {
          [config?.variable || ""]: isConditionSuccess
            ? BOOLEAN_RESULT.TRUE
            : BOOLEAN_RESULT.FALSE,
          [CURRENT_TOKEN_PRICE]: priceAndMarketcap?.price,
          [CURRENT_TOKEN_MARKETCAP]: priceAndMarketcap?.marketcap,
        });
      },
    });

  private getContractSniper = async (
    config: IEVMSnipeContractNodeConfig,
  ): Promise<ContractSniper> => {
    const listNodeEndpoint = await getNodeEndpoints(config.nodeEndpointGroupId);
    const eventAbi = buildEventAbi(
      JSON.parse(config?.contractAbi || "[]"),
      config?.eventName,
    );
    if (!eventAbi) {
      throw new Error("Event not found in contract ABI");
    }
    const input = config?.input as ISnipeContractInput;
    return this.evmContractSnipperManager.getContractSniper({
      ...input,
      eventAbi,
      listNodeEndpoint,
    });
  };

  snipeContract: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IEVMSnipeContractNodeConfig>({
      flowProfile,
      taskName: "snipeContract",
      timeout: 0,
      withoutBrowser: true,
      taskFn: async (_page, config) => {
        const contractSniper = await this.getContractSniper(config);
        let result: ISnipeContractResult | null = null;

        // a finished sniper can still have events that no profile took
        while (result === null) {
          throwIfNodeStopped(); // a deleted thread must not take an event
          const { isRunning } = contractSniper;
          result = await contractSniper.getOldestResult();
          if (result === null && !isRunning) {
            throw new Error("Contract sniper ended without a new event");
          }
          if (result === null) {
            await sleep(1000);
          }
        }

        return saveVariables(flowProfile, result);
      },
    });

  readFromContract: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IEVMReadFromContractNodeConfig>({
      flowProfile,
      taskName: "readFromContract",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );
        const contractAddress = getActualValue(
          config?.contractAddress || "",
          listVariable,
        );

        const timeout = getTimeout(config);
        let listInput = config?.listInput || [];
        listInput = listInput?.map((input: string) => {
          const actualInput = getActualValue(input, listVariable);
          return actualInput;
        });
        const [result, err] = await this.evmProvider.readFromContract(
          contractAddress,
          JSON.parse(config?.contractAbi || "[]"),
          config?.method || "",
          listInput,
          listNodeProvider,
          timeout,
        );
        if (err) {
          throw err;
        }

        const variableToSaveResult = config?.listVariable || [];
        if (_.isArray(result) && variableToSaveResult.length > 1) {
          return saveVariables(
            flowProfile,
            _.zipObject(variableToSaveResult, result),
          );
        }
        return saveVariable(flowProfile, variableToSaveResult[0], result);
      },
    });

  writeToContract: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IEVMWriteContractNodeConfig>({
      flowProfile,
      taskName: "writeToContract",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );
        const contractAddress = getActualValue(
          config?.contractAddress || "",
          listVariable,
        );
        const gasPrice = getActualValue(
          config?.transactionConfig?.gasPrice?.toString() || "",
          listVariable,
        );
        const gasLimit = getActualValue(
          config?.transactionConfig?.gasLimit?.toString() || "",
          listVariable,
        );
        const nativeTokenAmount = getActualValue(
          config?.transactionConfig?.nativeTokenAmount?.toString() || "",
          listVariable,
        );
        let transactionConfig: ITransactionConfigEVM =
          config?.transactionConfig;
        transactionConfig = {
          ...transactionConfig,
          gasLimit,
          gasPrice,
          nativeTokenAmount,
        };

        const timeout = getTimeout(config);
        const privateKey = getSecretValue(
          config?.privateKey || "",
          listVariable,
        );
        const listInput = (config?.listInput || []).map((input: string) =>
          getActualValue(input, listVariable),
        );
        const [txHash, err] = await this.evmProvider.writeToContract(
          privateKey,
          contractAddress,
          JSON.parse(config?.contractAbi || "[]"),
          config?.method || "",
          listInput,
          listNodeProvider,
          transactionConfig,
          timeout,
        );
        if (err) {
          throw err;
        }

        return saveVariable(flowProfile, config?.variable, txHash);
      },
    });
}

export const registerOnChainHandlers = (
  handlers: Map<string, NodeHandler>,
  args: WorkflowRunnerArgs,
) => {
  const s = new OnChainWorkflow(args);
  handlers.set(WORKFLOW_TYPE.GET_WALLET_BALANCE, s.getWalletBalance);
  handlers.set(WORKFLOW_TYPE.TRANSFER_TOKEN, s.transferToken);
  handlers.set(WORKFLOW_TYPE.GET_TOKEN_PRICE, s.getTokenPrice);
  handlers.set(WORKFLOW_TYPE.CHECK_TOKEN_PRICE, s.checkTokenPrice);
  handlers.set(WORKFLOW_TYPE.CHECK_MARKETCAP, s.checkMarketcap);
  handlers.set(WORKFLOW_TYPE.EVM_SNIPE_CONTRACT, s.snipeContract);
  handlers.set(WORKFLOW_TYPE.CONVERT_TOKEN_AMOUNT, s.convertTokenAmount);
  handlers.set(WORKFLOW_TYPE.EVM_READ_FROM_CONTRACT, s.readFromContract);
  handlers.set(WORKFLOW_TYPE.EVM_WRITE_TO_CONTRACT, s.writeToContract);
  handlers.set(WORKFLOW_TYPE.EVM_APPROVE_REVOKE_TOKEN, s.approveRevokeTokenEVM);
  handlers.set(WORKFLOW_TYPE.EXECUTE_TRANSACTION, s.executeTransaction);
  handlers.set(WORKFLOW_TYPE.SELECT_TOKEN, s.selectToken);
  handlers.set(WORKFLOW_TYPE.SELECT_CHAIN, s.selectChain);
  handlers.set(WORKFLOW_TYPE.GET_GAS_PRICE, s.getGasPrice);
  handlers.set(WORKFLOW_TYPE.GET_PRIORITY_FEE, s.getPriorityFee);
  handlers.set(WORKFLOW_TYPE.GENERATE_VANITY_ADDRESS, s.generateVanityAddress);
};
