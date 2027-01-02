import {
  ILaunchTokenPumpfunNodeConfig,
  IClaimCreatorFeePumpfunNodeConfig,
} from "@/electron/type";
import { getActualValue, getSecretValue } from "@/electron/simulator/util";
import { getNodeEndpoints, getTimeout, saveVariables } from "./nodeHelper";
import { ThreadManager } from "./threadManager";
import { WORKFLOW_TYPE } from "@/electron/constant";
import { Pumpfun } from "@/electron/simulator/category/onchain/pumpfun";
import { WorkflowRunnerArgs, NodeHandler } from "./index";

export class LaunchTokenWorkflow {
  threadManager: ThreadManager;
  private pumpfun: Pumpfun;

  constructor({ threadManager, pumpfun }: WorkflowRunnerArgs) {
    this.threadManager = threadManager;
    this.pumpfun = pumpfun;
  }

  launchTokenPumpfun: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ILaunchTokenPumpfunNodeConfig>({
      flowProfile,
      taskName: "launchTokenPumpfun",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );

        const privateKey = getSecretValue(
          config?.privateKey || "",
          listVariable,
        );
        const buyAmountSol = getActualValue(
          config?.buyAmountSol || "0",
          listVariable,
        );
        const unitLimit = getActualValue(
          config?.unitLimit || "0",
          listVariable,
        );
        const unitPrice = getActualValue(
          config?.unitPrice || "0",
          listVariable,
        );
        const tokenName = getActualValue(config?.tokenName || "", listVariable);
        const symbol = getActualValue(config?.symbol || "", listVariable);
        const description = getActualValue(
          config?.description || "",
          listVariable,
        );
        const imageUrl = getActualValue(config?.imageUrl || "", listVariable);
        const twitter = getActualValue(config?.twitter || "", listVariable);
        const telegram = getActualValue(config?.telegram || "", listVariable);
        const website = getActualValue(config?.website || "", listVariable);
        const vanityAddressPrivateKey = getSecretValue(
          config?.vanityAddressPrivateKey || "",
          listVariable,
        );

        config = {
          ...config,
          privateKey,
          buyAmountSol,
          unitLimit,
          unitPrice,
          tokenName,
          symbol,
          description,
          imageUrl,
          twitter,
          telegram,
          website,
          vanityAddressPrivateKey,
        };

        const [txHash, tokenAddress, err] = await this.pumpfun.createToken(
          privateKey,
          listNodeProvider,
          config,
          getTimeout(config),
        );
        if (err) {
          throw err;
        }

        return saveVariables(flowProfile, {
          [config?.variableTxHash || ""]: txHash,
          [config?.variableTokenAddress || ""]: tokenAddress,
        });
      },
    });

  claimCreatorFeePumpfun: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IClaimCreatorFeePumpfunNodeConfig>({
      flowProfile,
      taskName: "claimCreatorFeePumpfun",
      withoutBrowser: true,
      taskFn: async (_page, config, listVariable) => {
        const listNodeProvider = await getNodeEndpoints(
          config.nodeEndpointGroupId,
        );

        const privateKey = getSecretValue(
          config?.privateKey || "",
          listVariable,
        );
        const minClaimAmountSol = getActualValue(
          config?.minClaimAmountSol || "0",
          listVariable,
        );
        const unitLimit = getActualValue(
          config?.unitLimit || "0",
          listVariable,
        );
        const unitPrice = getActualValue(
          config?.unitPrice || "0",
          listVariable,
        );

        const [txHash, claimedAmount, err] = await this.pumpfun.claimCreatorFee(
          privateKey,
          listNodeProvider,
          { ...config, minClaimAmountSol, unitLimit, unitPrice },
          getTimeout(config),
        );
        if (err) {
          throw err;
        }

        return saveVariables(flowProfile, {
          [config?.variableTxHash || ""]: txHash || "",
          [config?.variableAmount || ""]: claimedAmount,
        });
      },
    });
}

export const registerLaunchTokenHandlers = (
  handlers: Map<string, NodeHandler>,
  args: WorkflowRunnerArgs,
) => {
  const s = new LaunchTokenWorkflow(args);
  handlers.set(WORKFLOW_TYPE.LAUNCH_TOKEN_PUMPFUN, s.launchTokenPumpfun);
  handlers.set(
    WORKFLOW_TYPE.CLAIM_CREATOR_FEE_PUMPFUN,
    s.claimCreatorFeePumpfun,
  );
};
