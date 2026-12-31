import { useEffect, useRef, useState } from "react";
import { message } from "antd";
import { useDispatch, useStore } from "react-redux";
import { uid } from "uid";
import { MESSAGE, RESPONSE_CODE } from "@/electron/constant";
import {
  ICheckMarketcapNodeConfig,
  ICheckTokenPriceNodeConfig,
  IEVMSnipeContractNodeConfig,
  IWorkflowVariable,
} from "@/electron/type";
import {
  actClearThreads,
  actSetIsRun,
  actSetRunId,
  actSetListRunningWorkflow,
  actSetMarketcapCheckingData,
  actSetPriceCheckingData,
  actSetSampleContractSniperResults,
  actSyncWorkflowData,
} from "@/redux/workflowRunner";
import { RootState } from "@/redux/store";
import { responseManager } from "@/service/responseManager";
import { actSetMapOpenProfileId } from "@/redux/campaignProfile";
import { useTranslation } from "./useTranslation";

const useStopThread = () => {
  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      const { requestId, isDone } = payload;
      if (isDone) {
        responseManager.saveResponse(
          responseManager.getKey(MESSAGE.TERMINATE_THREAD_RES, requestId),
          isDone,
        );
      }
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.TERMINATE_THREAD_RES,
      handler,
    );

    return () => {
      unsubscribe?.();
    };
  }, []);

  const stopThread = async (
    workflowId: number,
    campaignId: number,
    listThreadID: string[],
    runId?: string | null,
  ) => {
    console.warn(
      `Stop campaign:${campaignId}, workflow: "${workflowId}, threads: ${listThreadID.join(", ")}`,
    );
    const uniqRequestId = uid(10);
    window?.electron?.send(MESSAGE.TERMINATE_THREAD, {
      runId,
      listThreadID,
      workflowId,
      campaignId,
      requestId: uniqRequestId,
    });

    await responseManager.getResponse(
      responseManager.getKey(MESSAGE.TERMINATE_THREAD_RES, uniqRequestId),
    );
  };

  return { stopThread };
};

const useGetSampleContractSniperResult = () => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      setLoading(false);
      setIsSuccess(true);
      dispatch(
        actSetSampleContractSniperResults({
          data: payload?.data || [],
          totalData: payload?.totalData,
        }),
      );
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_SAMPLE_CONTRACT_SNIPER_RESULT_RES,
      handler,
    );

    return () => {
      unsubscribe?.();
    };
  }, []);

  const getSampleContractSniperResult = ({
    config,
    sampleSize,
    campaignId,
    workflowId,
  }: {
    config: IEVMSnipeContractNodeConfig;
    sampleSize: number;
    campaignId: number;
    workflowId: number;
  }) => {
    setIsSuccess(false);
    setLoading(true);
    window?.electron?.send(MESSAGE.GET_SAMPLE_CONTRACT_SNIPER_RESULT, {
      config,
      sampleSize,
      campaignId,
      workflowId,
    });
  };

  return { loading, isSuccess, getSampleContractSniperResult };
};

const useGetPriceCheckingData = () => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      setLoading(false);
      setIsSuccess(true);
      dispatch(actSetPriceCheckingData({ data: payload?.data || [] }));
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_PRICE_CHECKING_DATA_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const getPriceCheckingData = ({
    config,
  }: {
    config: ICheckTokenPriceNodeConfig;
  }) => {
    setIsSuccess(false);
    setLoading(true);
    window?.electron?.send(MESSAGE.GET_PRICE_CHECKING_DATA, {
      config,
    });
  };

  return { loading, isSuccess, getPriceCheckingData };
};

const useGetMarketcapCheckingData = () => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      setLoading(false);
      setIsSuccess(true);
      dispatch(actSetMarketcapCheckingData({ data: payload?.data || [] }));
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_MARKETCAP_CHECKING_DATA_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const getMarketcapCheckingData = ({
    config,
  }: {
    config: ICheckMarketcapNodeConfig;
  }) => {
    setIsSuccess(false);
    setLoading(true);
    window?.electron?.send(MESSAGE.GET_MARKETCAP_CHECKING_DATA, {
      config,
    });
  };

  return { loading, isSuccess, getMarketcapCheckingData };
};

const useStartWorkflow = () => {
  const { translate } = useTranslation();
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const lastRequestRef = useRef<{
    workflowId: number;
    campaignId: number;
  } | null>(null);

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      const { code, runId, reason, error } = payload;
      if (code === RESPONSE_CODE.DUPLICATE_ERROR) {
        message.warning(translate("workflow.workflowIsRunning"));
        // show the run that works already
        if (lastRequestRef.current) {
          window?.electron?.send(
            MESSAGE.WORKFLOW_SYNC_DATA_TO_UI,
            lastRequestRef.current,
          );
        }
      } else if (runId) {
        dispatch(actSetRunId(runId));
        dispatch(actSetIsRun(true));
      } else {
        message.error(reason || error);
        dispatch(actSetIsRun(false));
      }
      setLoading(false);
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.START_WORKFLOW_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const startWorkflow = (
    workflowId: number,
    campaignId: number,
    encryptKey: string,
    overrideListVariable?: IWorkflowVariable[],
  ) => {
    setLoading(true);
    lastRequestRef.current = { workflowId, campaignId: campaignId || 0 };
    window?.electron?.send(MESSAGE.START_WORKFLOW, {
      workflowId,
      campaignId,
      encryptKey,
      overrideListVariable,
    });
  };

  return { startWorkflow, loading };
};

const useStopWorkflow = () => {
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();
  const store = useStore<RootState>();

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      setLoading(false);
      const { runId } = payload;
      // a run from the list was stopped, not the one in the editor
      if (runId && runId !== store.getState().WorkflowRunner.runId) {
        return;
      }
      dispatch(actSetIsRun(false));
      dispatch(actClearThreads());
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.STOP_WORKFLOW_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const stopWorkflow = (
    workflowId: number,
    campaignId: number,
    runId?: string | null,
  ) => {
    setLoading(true);
    window?.electron?.send(MESSAGE.STOP_WORKFLOW, {
      runId,
      workflowId,
      campaignId,
    });
  };

  return { loading, stopWorkflow };
};

// the new state comes back with WORKFLOW_BATCH_UPDATE
const usePauseWorkflow = () => {
  const setWorkflowPaused = (runId: string, isPaused: boolean) => {
    window?.electron?.send(MESSAGE.PAUSE_WORKFLOW, { runId, isPaused });
  };

  return { setWorkflowPaused };
};

const useSyncWorkflowData = () => {
  const dispatch = useDispatch();
  const lastRequestRef = useRef<{
    workflowId: number;
    campaignId: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      const { workflowId, campaignId, data, mapOpenProfileId } = payload;
      const lastRequest = lastRequestRef.current;
      // answer to an older question, the user already opened something else
      if (
        workflowId !== lastRequest?.workflowId ||
        campaignId !== lastRequest?.campaignId
      ) {
        return;
      }

      dispatch(actSetMapOpenProfileId(mapOpenProfileId));
      if (workflowId) {
        dispatch(
          actSyncWorkflowData({
            runId: data?.runId || null,
            mapError: data?.mapNodeError || {},
            isRunning: Boolean(data?.isRunning),
            mapThread: data?.mapThread || {},
            isSleeping: Boolean(data?.isSleeping),
            isPaused: Boolean(data?.isPaused),
            currentRound: data?.currentRound || 0,
            mapMinMaxDuration: data?.mapMinMaxDuration || {},
            mapNodeSlots: data?.mapNodeSlots || {},
          } as any),
        );
      }

      setLoading(false);
      setIsSuccess(true);
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.WORKFLOW_SYNC_DATA_TO_UI_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  // @workflowId = 0: only which profiles of the campaign are open in a browser
  const syncWorkflowData = (workflowId: number, campaignId: number) => {
    const request = { workflowId, campaignId: campaignId || 0 };
    lastRequestRef.current = request;
    setLoading(true);
    setIsSuccess(false);
    window?.electron?.send(MESSAGE.WORKFLOW_SYNC_DATA_TO_UI, request);
  };

  return { loading, isSuccess, syncWorkflowData };
};

const useGetListRunningWorkflow = () => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      const { data } = payload;
      dispatch(actSetListRunningWorkflow(data || []));
      setLoading(false);
      setIsSuccess(true);
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_LIST_RUNNING_WORKFLOW_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const getListRunningWorkflow = () => {
    setLoading(true);
    setIsSuccess(false);
    window?.electron?.send(MESSAGE.GET_LIST_RUNNING_WORKFLOW, {});
  };

  return { loading, isSuccess, getListRunningWorkflow };
};

const useStopAllWorkflow = () => {
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const handler = (_event: any, _payload: any) => {
      setLoading(false);
      setIsSuccess(true);
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.STOP_ALL_WORKFLOW_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const stopAllWorkflow = () => {
    setLoading(true);
    setIsSuccess(false);
    window?.electron?.send(MESSAGE.STOP_ALL_WORKFLOW, {});
  };

  return { loading, isSuccess, stopAllWorkflow };
};

const useRunJavaScriptCode = () => {
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      const { data, error } = payload;
      setResult(error || data);
      setLoading(false);
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.RUN_JAVASCRIPT_CODE_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const runJavaScriptCode = (
    code: string,
    listVariable: IWorkflowVariable[],
  ) => {
    setLoading(true);
    window?.electron?.send(MESSAGE.RUN_JAVASCRIPT_CODE, {
      code,
      listVariable,
    });
  };

  return { runJavaScriptCode, loading, result };
};

// the variables of one thread of a run, as they are now
const useGetThreadVariable = () => {
  const [listVariable, setListVariable] = useState<IWorkflowVariable[]>([]);
  const requestIdRef = useRef("");

  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      if (payload?.requestId === requestIdRef.current) {
        setListVariable(payload?.data || []);
      }
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_THREAD_VARIABLE_RES,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const getThreadVariable = (runId: string, threadID: string) => {
    requestIdRef.current = uid(10);
    window?.electron?.send(MESSAGE.GET_THREAD_VARIABLE, {
      requestId: requestIdRef.current,
      runId,
      threadID,
    });
  };

  return { listVariable, getThreadVariable };
};

export {
  useStopThread,
  useGetThreadVariable,
  useGetSampleContractSniperResult,
  useStartWorkflow,
  useStopWorkflow,
  usePauseWorkflow,
  useSyncWorkflowData,
  useGetListRunningWorkflow,
  useStopAllWorkflow,
  useRunJavaScriptCode,
  useGetPriceCheckingData,
  useGetMarketcapCheckingData,
};
