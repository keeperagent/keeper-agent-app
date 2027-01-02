import { useMemo, useEffect, useState } from "react";
import { connect } from "react-redux";
import { Tooltip, Form, Dropdown, App } from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import { RootState } from "@/redux/store";
import {
  UndoOutlineIcon,
  RedoOutlineIcon,
  QuestionIcon,
  RefreshIcon,
} from "@/component/Icon";
import {
  PlayButton,
  PauseButton,
  BookMarkButton,
  IconButton,
  IconButtonGroup,
} from "@/component/Button";
import { usePlayState } from "@/component/Button/PlayButton/usePlayState";
import { ICampaign, IWorkflow } from "@/electron/type";
import { IWorkflowData, IUser } from "@/types/interface";
import { PasswordInput } from "@/component/Input";
import {
  checkWorkflow,
  WorkflowIssueType,
} from "@/electron/simulator/workflow/checkWorkflow";
import {
  useUpdateWorkflow,
  useTranslation,
  useStartWorkflow,
  useStopWorkflow,
  usePauseWorkflow,
  useGetCacheEncryptKey,
  useSetCacheEncryptKey,
  useGetListRunningWorkflow,
} from "@/hook";
import {
  actUndo,
  actRedo,
  IUndoRedo,
  IWorkflowRunnerState,
  actSetShowModalSetting,
  actSetIsSaved,
  actClearWhenStop,
  actSetCurrentRound,
  actSetMapError,
  stoppedPercentSelector,
} from "@/redux/workflowRunner";
import { actSaveSelectedWorkflow } from "@/redux/workflow";
import ModalResetCampaignProfile from "@/component/ModalResetCampaignProfile";
import { actSetModalCampaignOpen } from "@/redux/campaign";
import { trimText } from "@/service/util";
import { EMPTY_STRING, CAMPAIGN_VIEW_MODE } from "@/config/constant";
import { actSaveCampaignProfileStatus, IStatus } from "@/redux/campaignProfile";
import dayjs from "dayjs";
import { Wrapper, OptionWrapper } from "./style";

const ISSUE_TRANSLATION_KEY = {
  [WorkflowIssueType.NO_FIRST_NODE]: "workflow.startNodeNotConnected",
  [WorkflowIssueType.NODE_NOT_READY]: "workflow.nodeNotReady",
  [WorkflowIssueType.SUCCESS_NOT_CONNECTED]: "workflow.successNotConnected",
  [WorkflowIssueType.ERROR_NOT_CONNECTED]: "workflow.errorNotConnected",
};

// Smaller than the default tooltip, to suit the small buttons
const SMALL_TOOLTIP_STYLES = {
  container: {
    fontSize: "1.1rem",
    minHeight: "unset",
    padding: "0.6rem 0.8rem",
  },
};

// TEMP_TIER_BYPASS — set to false (or delete) to restore real tier checks.
const TEMP_SKIP_TIER_FOR_TESTING = true;

const renderListWorkflowTooltip = (
  campaign: ICampaign | null,
  selectedWorkflow: IWorkflow | null,
  onViewWorkflow: (campaign: ICampaign | null, workflowId: number) => void,
  translate: any,
) => {
  const { listWorkflow = [] } = campaign || {};
  if (!campaign && selectedWorkflow) {
    listWorkflow.push(selectedWorkflow);
  }

  if (listWorkflow?.length === 1) {
    return (
      <div className="info">
        <div className="label">{`${translate("workflow.workflow")}:`}</div>
        <div className="value">
          {trimText(listWorkflow[0]?.name || EMPTY_STRING, 30)}
        </div>
      </div>
    );
  }

  const items = listWorkflow
    ?.filter((workflow: IWorkflow) => workflow?.id !== selectedWorkflow?.id)
    .map((workflow: IWorkflow, index: number) => ({
      key: workflow?.id!,
      label: (
        <OptionWrapper onClick={() => onViewWorkflow(campaign, workflow?.id!)}>
          <div className="name">
            {index + 1}. {workflow?.name}
          </div>
          <div className="description">{workflow?.note || EMPTY_STRING}</div>
        </OptionWrapper>
      ),
    }));

  return (
    <Dropdown menu={{ items }} placement="bottomLeft">
      <div className={items?.length ? "info clickable" : "info"}>
        <div className="label">{`${translate("workflow.workflow")}:`}</div>
        <div className="value">
          {trimText(selectedWorkflow?.name || EMPTY_STRING, 30)}
        </div>
      </div>
    </Dropdown>
  );
};

type IProps = {
  selectedCampaign: ICampaign | null;
  selectedWorkflow: IWorkflow | null;
  runId: string | null;
  isRunning: boolean;
  isWaitingInQueue: boolean;
  isPaused: boolean;
  stoppedPercent: number;
  isSaved: boolean;
  flowData: IUndoRedo | null;
  actClearWhenStop: () => void;
  actSetShowModalSetting: (payload: boolean) => void;
  actSetModalCampaignOpen: (payload: boolean) => void;
  actSetIsSaved: (payload: boolean) => void;
  actUndo: () => void;
  actRedo: () => void;
  actSaveSelectedWorkflow: (payload: IWorkflow | null) => void;
  actSaveCampaignProfileStatus: (payload: IStatus) => void;
  actSetCurrentRound: (payload: number) => void;
  actSetMapError: (payload: IWorkflowRunnerState["mapError"]) => void;
  user: IUser | null;
};

const WorkflowContent = (props: IProps) => {
  const { notification } = App.useApp();
  const { translate } = useTranslation();
  const { selectedCampaign, selectedWorkflow, user } = props;
  const { runId, isRunning, isWaitingInQueue, isSaved, flowData } = props;
  const { isPaused, stoppedPercent } = props;
  const {
    redoable = false,
    undoable = false,
    past = [],
    future = [],
  } = flowData || {};
  const { edges = [], nodes = [] } = flowData?.present || {};
  const hasUnsavedChange = !isSaved && (past?.length > 0 || future?.length > 0);
  const { pathname } = useLocation();
  const { updateWorkflow } = useUpdateWorkflow();
  const { startWorkflow, loading: isStartWorkflowLoading } = useStartWorkflow();
  const { stopWorkflow, loading: isStopWorkflowLoading } = useStopWorkflow();
  const { isPending, isShownRunning } = usePlayState(
    isRunning,
    isStartWorkflowLoading || isStopWorkflowLoading,
  );
  const { setWorkflowPaused } = usePauseWorkflow();
  const { getListRunningWorkflow } = useGetListRunningWorkflow();
  const [isModalResetOpen, setModalResetOpen] = useState(false);
  const [encryptKey, setEncryptKey] = useState("");
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const {
    getCacheEncryptKey,
    hasEncryptKey,
    cachedEncryptKey,
    loading: isGetCacheEncryptKeyLoading,
  } = useGetCacheEncryptKey();
  const { setCacheEncryptKey } = useSetCacheEncryptKey();

  useEffect(() => {
    if (isGetCacheEncryptKeyLoading) {
      return;
    }

    if (!hasEncryptKey) {
      setEncryptKey("");
    }
  }, [isGetCacheEncryptKeyLoading, hasEncryptKey]);

  useEffect(() => {
    setEncryptKey(cachedEncryptKey);
  }, [cachedEncryptKey]);

  const isCampaignView = useMemo(() => {
    return pathname === "/dashboard/campaign";
  }, [pathname]);

  useEffect(() => {
    if (selectedCampaign?.id && isCampaignView) {
      getCacheEncryptKey(selectedCampaign?.id);
    }
    setEncryptKey("");
    form.setFieldValue("encryptKey", "");
  }, [selectedCampaign?.id, selectedWorkflow?.id, isCampaignView]);

  // the list says if the open run waits. After this, the backend sends it on every change
  useEffect(() => {
    getListRunningWorkflow();
  }, []);

  const onSaveFlow = async () => {
    const workflowData: IWorkflowData = {
      nodes,
      edges,
    };

    const data = JSON.stringify(workflowData);
    const isWorkflowSaved = await updateWorkflow({
      id: selectedWorkflow?.id,
      data,
    });
    if (!isWorkflowSaved) {
      return;
    }

    props?.actSetIsSaved(true);
    props?.actSaveSelectedWorkflow({ ...selectedWorkflow, data });
    // during a run the canvas shows live data, keep it
    if (!isRunning) {
      props?.actClearWhenStop();
    }
  };

  const onUndo = () => {
    if (undoable) {
      props?.actUndo();
    }
  };

  const onRedo = () => {
    if (redoable) {
      props?.actRedo();
    }
  };

  const openModalSetting = () => {
    if (isCampaignView) {
      props?.actSetModalCampaignOpen(true);
    } else {
      props?.actSetShowModalSetting(true);
    }
  };

  const onViewProfile = () => {
    navigate(
      `${pathname}?campaignId=${selectedCampaign?.id}&mode=${CAMPAIGN_VIEW_MODE.VIEW_PROFILE}`,
    );
  };

  const onViewWorkflow = (campaign: ICampaign | null, workflowId: number) => {
    if (campaign) {
      navigate(
        `${pathname}?campaignId=${campaign?.id}&workflowId=${workflowId}&mode=${CAMPAIGN_VIEW_MODE.VIEW_WORKFLOW}`,
      );
    } else {
      navigate(
        `${pathname}?workflowId=${workflowId}&mode=${CAMPAIGN_VIEW_MODE.VIEW_WORKFLOW}`,
      );
    }
  };

  const onOpenModalResetCampaignProfile = () => {
    setModalResetOpen(true);
  };

  // marks every wrong node on the canvas and says what the first problem is
  const checkBeforeRun = (): boolean => {
    const issues = checkWorkflow(nodes as any, edges as any);
    const mapError: IWorkflowRunnerState["mapError"] = {};
    issues
      .filter((issue) => Boolean(issue.nodeId))
      .forEach((issue) => {
        const previousMessage = mapError[issue.nodeId]?.message;
        const message = translate(ISSUE_TRANSLATION_KEY[issue.type]);
        mapError[issue.nodeId] = {
          timestamp: Date.now(),
          message: previousMessage ? `${previousMessage}. ${message}` : message,
        };
      });
    props?.actSetMapError(mapError);

    if (issues.length > 0) {
      notification.error({
        title: translate("workflow.notReadyToRun"),
        description: translate(ISSUE_TRANSLATION_KEY[issues[0].type]),
      });
      return false;
    }
    return true;
  };

  const onStartWorkflow = async () => {
    const isFreeTier =
      !user?.tierStatus ||
      !user?.tierStatus?.pricingTier ||
      user?.tierStatus?.pricingTier?.price === 0;
    // TEMP_TIER_BYPASS — local testing only, revert before committing/shipping.
    if (isFreeTier && !TEMP_SKIP_TIER_FOR_TESTING) {
      notification.warning({
        title: translate("cantRunWorkflowWithFreeTier"),
        duration: 15,
      });
      return;
    }

    const expiredAt = user?.tierStatus?.expiredAt || 0;
    const isExpired =
      expiredAt > 0 && dayjs().isAfter(dayjs(Number(expiredAt)));
    if (isExpired) {
      notification.warning({
        title: translate("cantRunWorkflowWithExpiredPlan"),
        duration: 15,
      });
      return;
    }

    if (!checkBeforeRun()) {
      return;
    }

    // the run reads the saved workflow, so without saving it would run an old version
    if (hasUnsavedChange) {
      notification.warning({
        title: translate("workflow.dataIsNotSaved"),
        description: translate("workflow.saveBeforeRun"),
      });
      return;
    }

    startWorkflow(selectedWorkflow?.id!, selectedCampaign?.id!, encryptKey);

    // reset progress bar when run without campaign
    if (!selectedCampaign) {
      props?.actSetCurrentRound(0);
      props?.actSaveCampaignProfileStatus({
        totalProfile: 0,
        totalUnFinishedProfile: 0,
      });
    }
  };

  const onStopWorkflow = async () => {
    stopWorkflow(selectedWorkflow?.id!, selectedCampaign?.id!, runId);
  };

  const onChangeEncryptKey = (value: string) => {
    setEncryptKey(value);
    setCacheEncryptKey(selectedCampaign?.id || 0, value);
  };

  return (
    <Wrapper>
      <PlayButton
        onStop={onStopWorkflow}
        onStart={onStartWorkflow}
        isRunning={isShownRunning}
        isPending={isPending}
      />

      <PauseButton
        isVisible={isRunning && !isWaitingInQueue && !isPending}
        isPaused={isPaused}
        stoppedPercent={stoppedPercent}
        onPause={() => setWorkflowPaused(runId!, true)}
        onContinue={() => setWorkflowPaused(runId!, false)}
      />

      <BookMarkButton onClick={onSaveFlow} isSaved={!hasUnsavedChange} />

      <div className="tool">
        {isRunning && isWaitingInQueue && (
          <Tooltip title={translate("workflow.waitingInQueueTooltip")}>
            <div className="info waiting">
              <div className="value">
                {translate("workflow.waitingInQueue")}
              </div>
            </div>
          </Tooltip>
        )}

        {isCampaignView && (
          <div className="info">
            <div className="label">{`${translate("sidebar.campaign")}:`}</div>
            <div className="value">
              {trimText(selectedCampaign?.name || EMPTY_STRING, 30)}
            </div>
          </div>
        )}

        {renderListWorkflowTooltip(
          selectedCampaign,
          selectedWorkflow,
          onViewWorkflow,
          translate,
        )}

        {isCampaignView && (
          <div className="info clickable" onClick={onViewProfile}>
            <div className="label">{`${translate("profile.profile")}:`}</div>
            <div className="value">
              {trimText(
                selectedCampaign?.profileGroup?.name || EMPTY_STRING,
                30,
              )}
            </div>
          </div>
        )}

        {isCampaignView && (
          <IconButton
            title={translate("campaign.resetData")}
            icon={<RefreshIcon />}
            onClick={onOpenModalResetCampaignProfile}
          />
        )}

        <div className="info clickable" onClick={openModalSetting}>
          <div className="label">{`${translate(
            "profile.numberOfThread",
          )}:`}</div>
          <div className="value">
            {isCampaignView
              ? selectedCampaign?.numberOfThread
              : selectedWorkflow?.numberOfThread || 1}
          </div>
        </div>

        <div className="info clickable" onClick={openModalSetting}>
          <div className="label">{translate("workflow.loop")}:</div>
          <div className="value">
            {isCampaignView
              ? selectedCampaign?.numberOfRound
              : selectedWorkflow?.numberOfRound || 1}{" "}
            {translate("times")}
          </div>
        </div>

        <IconButtonGroup className="undo-redo">
          <IconButton
            title={`${translate("undo")} (${past?.length || 0})`}
            icon={<UndoOutlineIcon />}
            tooltipStyles={SMALL_TOOLTIP_STYLES}
            onClick={onUndo}
            disabled={!undoable}
          />
          <IconButton
            title={`${translate("redo")} (${future?.length || 0})`}
            icon={<RedoOutlineIcon />}
            tooltipStyles={SMALL_TOOLTIP_STYLES}
            onClick={onRedo}
            disabled={!redoable}
          />
        </IconButtonGroup>

        {isCampaignView && (
          <Form form={form}>
            <div className="encryptKey">
              <PasswordInput
                placeholder={translate("wallet.encryptKey")}
                width="20rem"
                onChange={onChangeEncryptKey}
                extendClass="encryptKey-campaign"
                name="encryptKey"
                initialValue={hasEncryptKey ? "•" : ""}
                shouldHideValue={true}
              />

              <Tooltip title={translate("workflow.encryptProfile")}>
                <div className="icon">
                  <QuestionIcon />
                </div>
              </Tooltip>
            </div>
          </Form>
        )}
      </div>

      <ModalResetCampaignProfile
        isModalOpen={isModalResetOpen}
        setModalOpen={setModalResetOpen}
        isResetAll={true}
      />
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    runId: state?.WorkflowRunner?.runId,
    isRunning: state?.WorkflowRunner?.isRunning,
    isPaused: state?.WorkflowRunner?.isPaused,
    stoppedPercent: stoppedPercentSelector(state),
    isWaitingInQueue: (state?.WorkflowRunner?.listRunningWorkflow || []).some(
      (running) =>
        running.runId === state?.WorkflowRunner?.runId &&
        Boolean(running.isWaiting),
    ),
    isSaved: state?.WorkflowRunner?.isSaved,
    flowData: state?.WorkflowRunner?.flowData,
    selectedCampaign: state?.Campaign?.selectedCampaign,
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
    user: state?.Auth?.user,
  }),
  {
    actUndo,
    actRedo,
    actSetShowModalSetting,
    actSetModalCampaignOpen,
    actSetIsSaved,
    actSaveSelectedWorkflow,
    actClearWhenStop,
    actSaveCampaignProfileStatus,
    actSetCurrentRound,
    actSetMapError,
  },
)(WorkflowContent);
