import { MESSAGE } from "@/electron/constant";
import {
  ICheckTokenPriceNodeConfig,
  IEVMSnipeContractNodeConfig,
  ISnipeContractInput,
} from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { runManager } from "@/electron/simulator/workflow/runManager";
import { setOpenInEditor } from "@/electron/simulator/workflow/monitor";
import { getOpenedProfiles } from "@/electron/simulator/openedProfiles";
import { runCoordinator } from "@/electron/execution/runCoordinator";
import { executeCodeWithVariable } from "@/electron/simulator/util";
import { ICheckTokenPriceInput } from "@/electron/simulator/category/pricing/priceChecking";
import { ICheckMarketcapInput } from "@/electron/simulator/category/pricing/marketcapChecking";
import { buildEventAbi } from "@/electron/simulator/category/onchain/evmContractSniper/eventAbi";
import { nodeEndpointDB } from "@/electron/database/nodeEndpoint";
import type {
  IpcTerminateThreadPayload,
  IpcStartWorkflowPayload,
  IpcStopWorkflowPayload,
  IpcPauseWorkflowPayload,
  IpcSyncWorkflowPayload,
  IpcSetOpenInEditorPayload,
  IpcGetThreadVariablePayload,
  IpcGetSampleContractSniperResultPayload,
  IpcGetPriceCheckingDataPayload,
  IpcGetMarketcapCheckingDataPayload,
  IpcRunJavascriptCodePayload,
} from "@/electron/ipcTypes";
import { onIpc } from "./helpers";

// the run the UI shows, or the one that works on this workflow + campaign when the UI has no run yet
const findRun = (runId?: string, workflowId?: number, campaignId?: number) => {
  return runId
    ? runManager.get(runId)
    : runManager.find(workflowId, campaignId);
};

export const runWorkflowRunnerController = () => {
  onIpc<IpcTerminateThreadPayload>(
    MESSAGE.TERMINATE_THREAD,
    MESSAGE.TERMINATE_THREAD_RES,
    async (event, payload) => {
      const { listThreadID, requestId, runId, campaignId, workflowId } =
        payload;
      const run = findRun(runId, workflowId, campaignId);
      await run?.deleteThreads(listThreadID);

      event.reply(MESSAGE.TERMINATE_THREAD_RES, {
        isDone: true,
        requestId,
      });
    },
  );

  onIpc<IpcStartWorkflowPayload>(
    MESSAGE.START_WORKFLOW,
    MESSAGE.START_WORKFLOW_RES,
    async (event, payload) => {
      const {
        workflowId,
        campaignId = 0,
        encryptKey = "",
        overrideListVariable,
      } = payload;
      const { code, runId, reason } =
        await runCoordinator.startWorkflowManually({
          workflowId: workflowId || 0,
          campaignId,
          encryptKey,
          overrideListVariable,
        });
      event.reply(MESSAGE.START_WORKFLOW_RES, { code, runId, reason });
    },
  );

  onIpc<IpcStopWorkflowPayload>(
    MESSAGE.STOP_WORKFLOW,
    MESSAGE.STOP_WORKFLOW_RES,
    async (event, payload) => {
      const { runId, workflowId, campaignId } = payload;
      const run = findRun(runId, workflowId, campaignId);
      await run?.stopWorkflow();

      event.reply(MESSAGE.STOP_WORKFLOW_RES, { runId: run?.runId || runId });
    },
  );

  onIpc<IpcPauseWorkflowPayload>(
    MESSAGE.PAUSE_WORKFLOW,
    MESSAGE.PAUSE_WORKFLOW_RES,
    async (event, payload) => {
      const { runId, isPaused } = payload;
      const run = runManager.get(runId);
      if (isPaused) {
        run?.pause();
      } else {
        run?.resume();
      }
      // the monitor of the run sends the new state to the editor
      event.reply(MESSAGE.PAUSE_WORKFLOW_RES, { runId });
    },
  );

  onIpc(
    MESSAGE.STOP_ALL_WORKFLOW,
    MESSAGE.STOP_ALL_WORKFLOW_RES,
    async (event, _payload) => {
      await runManager.stopAll();
      event.reply(MESSAGE.STOP_ALL_WORKFLOW_RES, {});
    },
  );

  onIpc<IpcSyncWorkflowPayload>(
    MESSAGE.WORKFLOW_SYNC_DATA_TO_UI,
    MESSAGE.WORKFLOW_SYNC_DATA_TO_UI_RES,
    async (event, payload) => {
      const { workflowId = 0, campaignId = 0 } = payload;
      const run = runManager.find(workflowId, campaignId);
      event.reply(MESSAGE.WORKFLOW_SYNC_DATA_TO_UI_RES, {
        workflowId,
        campaignId,
        // a run in the queue is active too, so the user can stop it. A run that is closing is not
        data: run
          ? { ...run.monitor.syncDataToUI(), isRunning: run.isActive }
          : null,
        mapOpenProfileId: getOpenedProfiles().getMapOpenProfileId(campaignId),
      });
    },
  );

  onIpc<IpcSetOpenInEditorPayload>(
    MESSAGE.WORKFLOW_SET_OPEN_IN_EDITOR,
    MESSAGE.WORKFLOW_SET_OPEN_IN_EDITOR_RES,
    async (_event, payload) => {
      setOpenInEditor(payload.workflowId, payload.campaignId);
    },
  );

  onIpc<IpcGetThreadVariablePayload>(
    MESSAGE.GET_THREAD_VARIABLE,
    MESSAGE.GET_THREAD_VARIABLE_RES,
    async (event, payload) => {
      const { requestId, runId, threadID } = payload;
      const run = runManager.get(runId);
      event.reply(MESSAGE.GET_THREAD_VARIABLE_RES, {
        requestId,
        data: run?.monitor.getThreadVariableForUI(threadID) || [],
      });
    },
  );

  onIpc(
    MESSAGE.GET_LIST_RUNNING_WORKFLOW,
    MESSAGE.GET_LIST_RUNNING_WORKFLOW_RES,
    async (event, _payload) => {
      event.reply(MESSAGE.GET_LIST_RUNNING_WORKFLOW_RES, {
        data: runManager.list(),
      });
    },
  );

  onIpc<IpcGetSampleContractSniperResultPayload>(
    MESSAGE.GET_SAMPLE_CONTRACT_SNIPER_RESULT,
    MESSAGE.GET_SAMPLE_CONTRACT_SNIPER_RESULT_RES,
    async (event, payload) => {
      const {
        config,
        sampleSize = 100,
        campaignId = 0,
        workflowId = 0,
      } = payload;

      const [listNodeProvider] = await nodeEndpointDB.getListEndpointUrl(
        config?.nodeEndpointGroupId || 0,
      );

      let input: ISnipeContractInput = (config as IEVMSnipeContractNodeConfig)
        ?.input!;

      const parsedContractAbi: any[] = JSON.parse(config?.contractAbi || "[]");
      const eventAbi = buildEventAbi(parsedContractAbi, config?.eventName);
      if (!eventAbi) {
        event.reply(MESSAGE.GET_SAMPLE_CONTRACT_SNIPER_RESULT_RES, {
          data: [],
          totalData: 0,
        });
        return;
      }

      input = {
        ...input,
        eventAbi,
        listNodeEndpoint: listNodeProvider,
      };

      const run = runManager.findLatest(workflowId, campaignId);
      const contractSniper =
        run?.executor.contractSniperManager.findContractSniper(input);
      if (!contractSniper) {
        event.reply(MESSAGE.GET_SAMPLE_CONTRACT_SNIPER_RESULT_RES, {
          data: [],
          totalData: 0,
        });
        return;
      }
      const [results, totalData] =
        contractSniper?.getSampleResult(sampleSize) || [];

      event.reply(MESSAGE.GET_SAMPLE_CONTRACT_SNIPER_RESULT_RES, {
        data: results,
        totalData,
      });
    },
  );

  onIpc<IpcGetPriceCheckingDataPayload>(
    MESSAGE.GET_PRICE_CHECKING_DATA,
    MESSAGE.GET_PRICE_CHECKING_DATA_RES,
    async (event, payload) => {
      let { config } = payload;
      config = config as ICheckTokenPriceNodeConfig;

      const input: ICheckTokenPriceInput = {
        dataSource: config?.dataSource || "",
        tokenAddress: config?.tokenAddress || "",
        coingeckoId: config?.coingeckoId || "",
        chainId: config?.chainId || 0,
        apiTimeout: config?.timeout || 0,
        poolInterval: config.poolInterval || 0,
        timeFrame: config?.timeFrame || 0,
      };

      const allData =
        runManager
          .listLatest()
          .map((run) =>
            run.executor.priceCheckingManager.findPriceChecking(input),
          )
          .find(Boolean)
          ?.getAllData() || [];

      event.reply(MESSAGE.GET_PRICE_CHECKING_DATA_RES, {
        data: allData,
      });
    },
  );

  onIpc<IpcGetMarketcapCheckingDataPayload>(
    MESSAGE.GET_MARKETCAP_CHECKING_DATA,
    MESSAGE.GET_MARKETCAP_CHECKING_DATA_RES,
    async (event, payload) => {
      let { config } = payload;
      config = config as ICheckTokenPriceNodeConfig;

      const input: ICheckMarketcapInput = {
        dataSource: config?.dataSource || "",
        tokenAddress: config?.tokenAddress || "",
        coingeckoId: config?.coingeckoId || "",
        chainId: config?.chainId || 0,
        apiTimeout: config?.timeout || 0,
        poolInterval: config.poolInterval || 0,
        timeFrame: config?.timeFrame || 0,
      };

      const allData =
        runManager
          .listLatest()
          .map((run) =>
            run.executor.marketcapCheckingManager.findMarketcapChecking(input),
          )
          .find(Boolean)
          ?.getAllData() || [];

      event.reply(MESSAGE.GET_MARKETCAP_CHECKING_DATA_RES, {
        data: allData,
      });
    },
  );

  onIpc<IpcRunJavascriptCodePayload>(
    MESSAGE.RUN_JAVASCRIPT_CODE,
    MESSAGE.RUN_JAVASCRIPT_CODE_RES,
    async (event, payload) => {
      try {
        const { code, listVariable = [] } = payload;
        const [result, err] = await executeCodeWithVariable(code, listVariable);
        event.reply(MESSAGE.RUN_JAVASCRIPT_CODE_RES, {
          data: result,
          error: err?.message,
        });
      } catch (error: any) {
        logEveryWhere({
          campaignId: 0,
          workflowId: 0,
          message: `Error while executing code: ${error?.message}`,
        });
        event.reply(MESSAGE.RUN_JAVASCRIPT_CODE_RES, {
          data: null,
          error: error?.message,
        });
      }
    },
  );
};
