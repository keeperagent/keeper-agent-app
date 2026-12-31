import { Fragment, useEffect, useRef } from "react";
import { App } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import {
  actSetIsRun,
  actClearThreads,
  actCleanThread,
  actSyncWorkflowData,
} from "@/redux/workflowRunner";
import { MESSAGE } from "@/electron/constant";
import { ICampaign, IWorkflow } from "@/electron/type";
import {
  useTranslation,
  useGetCampaignProfileStatus,
  useSyncWorkflowData,
} from "@/hook";
import { IRunEndedPayload } from "@/electron/ipcTypes";
import { getRunResult } from "./runResult";
import { IStatus, actSaveCampaignProfileStatus } from "@/redux/campaignProfile";

type IProps = {
  actSaveCampaignProfileStatus: (payload: IStatus) => void;
  actCleanThread: (payload: { threadID: string }) => void;
  actSetIsRun: (payload: boolean) => void;
  actSyncWorkflowData: (payload: any) => void;
  selectedCampaign: ICampaign | null;
  selectedWorkflow: IWorkflow | null;
  isRunning: boolean;
  runId: string | null;
  status: IStatus | null;
  actClearThreads: () => void;
};

// only the run of this workflow and campaign sends its state to the UI
const setOpenInEditor = (workflowId: number, campaignId: number) => {
  window?.electron?.send(MESSAGE.WORKFLOW_SET_OPEN_IN_EDITOR, {
    workflowId,
    campaignId,
  });
};

let totalProfile = 0;
let translateFunc: any = null;

const Monitor = (props: IProps) => {
  const { notification } = App.useApp();
  const { selectedCampaign, selectedWorkflow, isRunning, runId, status } =
    props;
  const { translate } = useTranslation();
  const { getCampaignProfileStatus } = useGetCampaignProfileStatus();
  const { syncWorkflowData } = useSyncWorkflowData();
  const getStatusIntervalRef = useRef<any>(null);

  const editorRef = useRef({ runId, isRunning, workflowId: 0, campaignId: 0 });
  editorRef.current = {
    runId,
    isRunning,
    workflowId: selectedWorkflow?.id || 0,
    campaignId: selectedCampaign?.id || 0,
  };

  // messages of all runs arrive here, the editor shows only one of them
  const isShownRun = (payload: any): boolean => {
    return Boolean(payload?.runId) && payload.runId === editorRef.current.runId;
  };

  // a run of the open workflow that was started somewhere else: by a schedule, a pipeline or an agent
  const isNewRunOfEditor = (payload: any): boolean => {
    const editor = editorRef.current;
    return (
      !editor.isRunning &&
      payload?.isRunning &&
      payload?.workflowId === editor.workflowId &&
      payload?.campaignId === editor.campaignId
    );
  };

  useEffect(() => {
    if (!selectedWorkflow?.id) {
      return;
    }
    const workflowId = selectedWorkflow.id;
    const campaignId = selectedCampaign?.id || 0;
    // before the sync, so no update is lost between the two
    setOpenInEditor(workflowId, campaignId);
    syncWorkflowData(workflowId, campaignId);
    return () => {
      setOpenInEditor(0, 0);
    };
  }, [selectedCampaign?.id, selectedWorkflow?.id]);

  useEffect(() => {
    const handler = (_event: any, payload: IRunEndedPayload) => {
      if (!isShownRun(payload)) {
        return;
      }
      props?.actSetIsRun(false);
      props?.actClearThreads();
      const { type, message } = getRunResult(payload, translateFunc);
      notification[type]({
        title: translateFunc("notification"),
        description: message,
      });
      if (payload.error) {
        return; // it broke, so its profiles are not finished
      }
      props?.actSaveCampaignProfileStatus({
        totalProfile,
        totalUnFinishedProfile: 0,
      });
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.WORKFLOW_RUN_ENDED,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    translateFunc = translate;
  }, [translate]);

  useEffect(() => {
    totalProfile = status?.totalProfile || 0;
  }, [status]);

  useEffect(() => {
    const handler = (event: any, payload: any) => {
      if (!isShownRun(payload)) {
        return;
      }
      const { threadID } = payload;
      props?.actCleanThread({ threadID });
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.WORKFLOW_THREAD_STOPPED,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    const handler = (event: any, payload: any) => {
      if (!isShownRun(payload) && !isNewRunOfEditor(payload)) {
        return;
      }

      const {
        mapThread,
        mapNodeError,
        mapMinMaxDuration,
        mapNodeSlots,
        isRunning,
        currentRound,
        isSleeping,
        isPaused,
      } = payload;
      props?.actSyncWorkflowData({
        runId: payload.runId,
        mapThread,
        mapError: mapNodeError,
        mapMinMaxDuration,
        mapNodeSlots,
        isRunning,
        currentRound,
        isSleeping,
        isPaused,
      });
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.WORKFLOW_BATCH_UPDATE,
      handler,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (selectedCampaign || selectedWorkflow) {
      getCampaignProfileStatus(
        selectedCampaign?.id || 0,
        selectedWorkflow?.id || 0,
      );
    }
  }, [selectedCampaign, selectedWorkflow]);

  useEffect(() => {
    const isRunWithoutCampaign = selectedWorkflow && !selectedCampaign;
    const intervalTime = isRunWithoutCampaign ? 2 * 1000 : 5 * 1000;
    if (isRunning && (selectedCampaign || selectedWorkflow)) {
      clearInterval(getStatusIntervalRef.current);
      getStatusIntervalRef.current = setInterval(() => {
        getCampaignProfileStatus(
          selectedCampaign?.id || 0,
          selectedWorkflow?.id || 0,
        );
      }, intervalTime);
    } else {
      clearInterval(getStatusIntervalRef.current);
    }

    return () => {
      clearInterval(getStatusIntervalRef.current);
    };
  }, [isRunning, selectedCampaign, selectedWorkflow]);

  return <Fragment />;
};

export default connect(
  (state: RootState) => ({
    selectedCampaign: state?.Campaign?.selectedCampaign,
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
    isRunning: state?.WorkflowRunner?.isRunning,
    runId: state?.WorkflowRunner?.runId,
    status: state?.CampaignProfile?.status,
  }),
  {
    actSaveCampaignProfileStatus,
    actSetIsRun,
    actClearThreads,
    actCleanThread,
    actSyncWorkflowData,
  },
)(Monitor);
