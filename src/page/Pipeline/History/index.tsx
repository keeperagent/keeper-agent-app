import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Drawer,
  PaginationProps,
  Popconfirm,
  Select,
  Spin,
  Table,
  Tag,
  Tooltip,
} from "antd";
import qs from "qs";
import { connect } from "react-redux";
import { useLocation } from "react-router-dom";
import { RootState } from "@/redux/store";
import { actSetPipelineExecutionPageSize } from "@/redux/pipelineExecution";
import {
  useDeletePipelineExecution,
  useGetListPipeline,
  useGetListPipelineExecution,
  useGetOnePipelineExecution,
  useOnExecutionUpdated,
  useStopPipeline,
  useTranslation,
  useListReset,
} from "@/hook";
import { SearchInput, TotalData } from "@/component";
import EmptyText from "@/component/EmptyText";
import TabAction from "@/component/TabAction";
import { DeleteButton } from "@/component/Button";
import { SettingIcon } from "@/component/Icon";
import StoredToolCalls from "@/component/StoredToolCalls";
import {
  EMPTY_STRING,
  TABLE_PAGE_OPTION,
  PAGE_SIZE_CHANGER,
} from "@/config/constant";
import { formatDurationBetween, formatTimeToDate } from "@/service/util";
import {
  AgentScheduleStatus,
  IPipeline,
  IPipelineExecution,
  IPipelineExecutionStep,
  PipelineExecutionTrigger,
  StepType,
} from "@/electron/type";
import ModalRunPipeline from "../ManagePipeline/ModalRunPipeline";
import ModalConfigLog from "./ModalConfigLog";
import { ExecutionDetailWrapper, HistoryPageWrapper } from "./style";

const statusColorMap: Record<string, string> = {
  [AgentScheduleStatus.SUCCESS]: "green",
  [AgentScheduleStatus.ERROR]: "red",
  [AgentScheduleStatus.INTERRUPTED]: "red",
  [AgentScheduleStatus.RUNNING]: "blue",
  [AgentScheduleStatus.SKIPPED]: "default",
};

const statusLabelKeyMap: Record<string, string> = {
  [AgentScheduleStatus.SUCCESS]: "scheduleLog.statusSuccess",
  [AgentScheduleStatus.ERROR]: "scheduleLog.statusError",
  [AgentScheduleStatus.INTERRUPTED]: "scheduleLog.statusInterrupted",
  [AgentScheduleStatus.RUNNING]: "scheduleLog.statusRunning",
  [AgentScheduleStatus.SKIPPED]: "scheduleLog.statusSkipped",
};

const triggerLabelKeyMap: Record<string, string> = {
  [PipelineExecutionTrigger.SCHEDULE]: "pipelineHistory.triggerSchedule",
  [PipelineExecutionTrigger.MANUAL]: "pipelineHistory.triggerManual",
  [PipelineExecutionTrigger.RERUN]: "pipelineHistory.triggerRerun",
};

type IStatusTagProps = {
  status?: string;
  translate: (key: string) => string;
};

const StatusTag = ({ status, translate }: IStatusTagProps) => {
  if (!status) {
    return <EmptyText />;
  }
  return (
    <Tag color={statusColorMap[status] || "default"}>
      {translate(statusLabelKeyMap[status] || "") || status}
    </Tag>
  );
};

type IStepBlockProps = {
  step: IPipelineExecutionStep;
  translate: (key: string) => string;
};

const StepBlock = ({ step, translate }: IStepBlockProps) => {
  const title =
    step.stepType === StepType.WORKFLOW
      ? step.workflow?.name || translate("schedule.typeWorkflow")
      : translate("schedule.typeAgent");
  const duration =
    step.startedAt && step.finishedAt
      ? formatDurationBetween(step.startedAt, step.finishedAt)
      : null;

  return (
    <div className="step">
      <div className="step-header">
        <span className="step-title">
          {step.pipelineStep?.order != null
            ? `#${step.pipelineStep.order} `
            : ""}
          {title}
        </span>
        <StatusTag status={step.status} translate={translate} />
        {duration && <span className="sub-text">{duration}</span>}
        {step.stepType === StepType.WORKFLOW && step.profileTotal != null && (
          <span className="sub-text">
            {`${step.profileSuccess || 0} / ${step.profileTotal} ${translate("pipelineHistory.profilesOk")}`}
            {step.profileFailed
              ? `, ${step.profileFailed} ${translate("pipelineHistory.profilesFailed")}`
              : ""}
          </span>
        )}
        {step.isTruncated && (
          <Tag color="orange">{translate("pipelineHistory.truncated")}</Tag>
        )}
      </div>

      {step.errorMessage && (
        <Fragment>
          <div className="block-title">{translate("scheduleLog.error")}</div>
          <pre className="error">{step.errorMessage}</pre>
        </Fragment>
      )}
      {step.result && (
        <Fragment>
          <div className="block-title">{translate("scheduleLog.result")}</div>
          <pre>{step.result}</pre>
        </Fragment>
      )}
      {step.outputs && (
        <Fragment>
          <div className="block-title">
            {translate("pipelineHistory.outputs")}
          </div>
          <pre>{step.outputs}</pre>
        </Fragment>
      )}
      {step.toolCalls && (
        <Fragment>
          <div className="block-title">
            {translate("pipelineHistory.toolCalls")}
          </div>
          <StoredToolCalls toolCalls={step.toolCalls} />
        </Fragment>
      )}
    </div>
  );
};

type IProps = {
  listExecution: IPipelineExecution[];
  totalData: number;
  pageSize: number;
  listPipeline: IPipeline[];
  actionContainer: HTMLElement | null;
  actSetPipelineExecutionPageSize: (pageSize: number) => void;
};

let searchTimeOut: any;

const History = (props: IProps) => {
  const { listExecution, totalData, pageSize, listPipeline, actionContainer } =
    props;
  const { translate } = useTranslation();
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState("");
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [triggerType, setTriggerType] = useState<string | undefined>(undefined);
  const [pipelineId, setPipelineId] = useState<number | undefined>(undefined);
  const [scheduleId, setScheduleId] = useState<number | undefined>(undefined);
  const [campaignId, setCampaignId] = useState<number | undefined>(undefined);
  const location = useLocation();
  const {
    pipelineId: pipelineIdQuery,
    scheduleId: scheduleIdQuery,
    campaignId: campaignIdQuery,
    executionId: executionIdQuery,
  } = qs.parse(location.search, { ignoreQueryPrefix: true });

  useEffect(() => {
    const pipelineIdValue = Number(pipelineIdQuery?.toString());
    const scheduleIdValue = Number(scheduleIdQuery?.toString());
    setPipelineId(pipelineIdValue > 0 ? pipelineIdValue : undefined);
    const campaignIdValue = Number(campaignIdQuery?.toString());
    setScheduleId(scheduleIdValue > 0 ? scheduleIdValue : undefined);
    setCampaignId(campaignIdValue > 0 ? campaignIdValue : undefined);
  }, [pipelineIdQuery, scheduleIdQuery, campaignIdQuery]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<number[]>([]);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [isConfigModalOpen, setConfigModalOpen] = useState(false);
  const [isRunModalOpen, setRunModalOpen] = useState(false);
  const [pipelineToRun, setPipelineToRun] = useState<IPipeline | null>(null);
  const [campaignIdToRun, setCampaignIdToRun] = useState<number | undefined>(
    undefined,
  );

  const { getListPipelineExecution, loading } = useGetListPipelineExecution();
  const {
    execution,
    loading: isDetailLoading,
    getOnePipelineExecution,
  } = useGetOnePipelineExecution();
  const {
    deletePipelineExecution,
    loading: isDeleteLoading,
    isSuccess: isDeleteSuccess,
  } = useDeletePipelineExecution();
  const { stopPipeline } = useStopPipeline();
  const { getListPipeline } = useGetListPipeline();

  useEffect(() => {
    getListPipeline({ page: 1, pageSize: 1000 });
  }, []);

  const fetchList = useCallback(() => {
    getListPipelineExecution({
      page,
      pageSize,
      searchText,
      status: status as AgentScheduleStatus | undefined,
      triggerType: triggerType as PipelineExecutionTrigger | undefined,
      pipelineId,
      scheduleId,
      campaignId,
    });
  }, [
    page,
    pageSize,
    searchText,
    status,
    triggerType,
    pipelineId,
    scheduleId,
    campaignId,
  ]);

  useEffect(() => {
    clearTimeout(searchTimeOut);
    searchTimeOut = setTimeout(fetchList, 200);
    return () => clearTimeout(searchTimeOut);
  }, [fetchList]);

  const onExecutionUpdated = useCallback(
    (listPipelineExecutionId: number[]) => {
      fetchList();
      if (detailId && listPipelineExecutionId.includes(detailId)) {
        getOnePipelineExecution(detailId);
      }
    },
    [fetchList, detailId],
  );
  useOnExecutionUpdated(onExecutionUpdated);

  // a link from the dashboard opens this run
  useEffect(() => {
    const executionIdValue = Number(executionIdQuery?.toString());
    if (executionIdValue > 0) {
      setDetailId(executionIdValue);
    }
  }, [executionIdQuery]);

  useEffect(() => {
    if (detailId) {
      getOnePipelineExecution(detailId);
    }
  }, [detailId]);

  useEffect(() => {
    if (!isDeleteLoading && isDeleteSuccess) {
      setSelectedRowKeys([]);
      fetchList();
    }
  }, [isDeleteLoading, isDeleteSuccess]);

  const onRerun = (record: IPipelineExecution) => {
    const pipeline =
      record.pipeline ||
      (listPipeline || []).find(
        (item: IPipeline) => item.id === record.pipelineId,
      );
    if (!pipeline) {
      return;
    }
    setPipelineToRun(pipeline as IPipeline);
    setCampaignIdToRun(record.campaignId || undefined);
    setRunModalOpen(true);
  };

  const columns = useMemo(
    () => [
      {
        title: translate("pipelineHistory.pipeline"),
        dataIndex: "pipeline",
        width: 240,
        render: (_: any, record: IPipelineExecution) => (
          <div>
            <div>
              {record.pipeline?.name || record.workflow?.name || EMPTY_STRING}
            </div>
            <div className="sub-text">
              {record.schedule?.name || record.campaign?.name || ""}
            </div>
          </div>
        ),
      },
      {
        title: translate("campaign.name"),
        dataIndex: "campaign",
        width: 200,
        render: (_: any, record: IPipelineExecution) =>
          record.campaign?.name || <EmptyText />,
      },
      {
        title: translate("pipelineHistory.trigger"),
        dataIndex: "triggerType",
        width: 130,
        render: (value: string) =>
          translate(triggerLabelKeyMap[value] || "") || value,
      },
      {
        title: translate("status"),
        dataIndex: "status",
        width: 140,
        render: (value: string) => (
          <StatusTag status={value} translate={translate} />
        ),
      },
      {
        title: translate("pipelineHistory.startedAt"),
        dataIndex: "startedAt",
        width: 190,
        render: (value: number) =>
          value ? formatTimeToDate(value) : <EmptyText />,
      },
      {
        title: translate("pipelineHistory.duration"),
        dataIndex: "finishedAt",
        width: 120,
        render: (_: any, record: IPipelineExecution) =>
          record.startedAt && record.finishedAt ? (
            formatDurationBetween(record.startedAt, record.finishedAt)
          ) : (
            <EmptyText />
          ),
      },
      {
        title: translate("scheduleLog.error"),
        dataIndex: "errorMessage",
        ellipsis: true,
        render: (_: any, record: IPipelineExecution) => {
          const text = record.errorMessage || record.skipReason;
          return text ? <Tooltip title={text}>{text}</Tooltip> : <EmptyText />;
        },
      },
      {
        title: "",
        dataIndex: "actions",
        width: 230,
        render: (_: any, record: IPipelineExecution) => (
          <div className="row-actions">
            <Button size="small" onClick={() => setDetailId(record.id!)}>
              {translate("pipelineHistory.details")}
            </Button>
            {record.status === AgentScheduleStatus.RUNNING &&
              record.pipelineId &&
              record.campaignId && (
                <Button
                  size="small"
                  danger
                  onClick={() =>
                    stopPipeline(record.pipelineId!, record.campaignId!)
                  }
                >
                  {translate("pipelineHistory.stop")}
                </Button>
              )}
            {record.status !== AgentScheduleStatus.RUNNING &&
              record.pipelineId &&
              record.campaignId && (
                <Button size="small" onClick={() => onRerun(record)}>
                  {translate("pipelineHistory.rerun")}
                </Button>
              )}
          </div>
        ),
      },
    ],
    [translate, listPipeline],
  );

  useListReset({
    page,
    pageSize,
    totalData,
    listFilter: [
      searchText,
      status,
      triggerType,
      pipelineId,
      scheduleId,
      campaignId,
    ],
    onSetPage: setPage,
    onSetSelectedRowKeys: setSelectedRowKeys,
  });

  const onTableChange = (pagination?: PaginationProps) => {
    if (pagination?.current !== page) {
      setPage(pagination?.current!);
    }
    if (pagination?.pageSize !== pageSize) {
      props.actSetPipelineExecutionPageSize(pagination?.pageSize!);
    }
  };

  const onShowTotalData = () => {
    let text = `${totalData} ${translate("data")}`;
    if (selectedRowKeys.length > 0) {
      text += `. ${selectedRowKeys.length} ${translate("data")} ${translate("selected")}`;
    }
    return <TotalData text={text} />;
  };

  const listStatusOption = Object.keys(statusLabelKeyMap).map(
    (value: string) => ({
      value,
      label: translate(statusLabelKeyMap[value]),
    }),
  );
  const listTriggerOption = Object.keys(triggerLabelKeyMap).map(
    (value: string) => ({
      value,
      label: translate(triggerLabelKeyMap[value]),
    }),
  );
  const listPipelineOption = (listPipeline || []).map(
    (pipeline: IPipeline) => ({ value: pipeline.id, label: pipeline.name }),
  );

  return (
    <HistoryPageWrapper>
      <div className="toolbar">
        <SearchInput
          onChange={setSearchText}
          value={searchText}
          placeholder={translate("button.search")}
          style={{ width: "30rem" }}
        />

        <Select
          size="large"
          className="custom-select"
          style={{ width: "22rem" }}
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder={translate("pipelineHistory.pipeline")}
          value={pipelineId}
          options={listPipelineOption}
          onChange={setPipelineId}
        />
        <Select
          size="large"
          className="custom-select"
          style={{ width: "16rem" }}
          allowClear
          placeholder={translate("status")}
          value={status}
          options={listStatusOption}
          onChange={setStatus}
        />
        <Select
          size="large"
          className="custom-select"
          style={{ width: "16rem" }}
          allowClear
          placeholder={translate("pipelineHistory.trigger")}
          value={triggerType}
          options={listTriggerOption}
          onChange={setTriggerType}
        />

        <Tooltip title={translate("workflow.setting")}>
          <div className="setting" onClick={() => setConfigModalOpen(true)}>
            <SettingIcon />
          </div>
        </Tooltip>
      </div>

      <TabAction container={actionContainer}>
        <Popconfirm
          title={
            <span style={{ width: "30rem", display: "block" }}>
              {translate("confirmDelete")}
            </span>
          }
          onConfirm={() => deletePipelineExecution(selectedRowKeys)}
          placement="left"
          disabled={selectedRowKeys.length === 0}
        >
          <span>
            <DeleteButton
              text={translate("button.delete")}
              loading={isDeleteLoading}
              disabled={selectedRowKeys.length === 0}
            />
          </span>
        </Popconfirm>
      </TabAction>

      <Table
        rowSelection={{
          selectedRowKeys,
          onChange: (keys: any) => setSelectedRowKeys(keys),
          columnWidth: 50,
        }}
        rowKey={(record: IPipelineExecution) => record.id!}
        dataSource={listExecution}
        columns={columns as any}
        pagination={{
          total: totalData,
          pageSize,
          pageSizeOptions: TABLE_PAGE_OPTION,
          current: page,
          showSizeChanger: PAGE_SIZE_CHANGER,
          size: "small",
          showTotal: onShowTotalData,
          locale: { items_per_page: `/ ${translate("page")}` },
        }}
        scroll={{ x: 1250, y: 650 }}
        loading={loading}
        onChange={onTableChange}
        size="middle"
      />

      <Drawer
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        width="64rem"
        title={translate("pipelineHistory.details")}
        destroyOnClose
      >
        {isDetailLoading && !execution && <Spin />}
        {execution && execution.id === detailId && (
          <ExecutionDetailWrapper>
            <div className="meta">
              <StatusTag status={execution.status} translate={translate} />
              <span>
                {execution.pipeline?.name || execution.workflow?.name}
              </span>
              <span className="sub-text">
                {execution.startedAt
                  ? formatTimeToDate(execution.startedAt)
                  : EMPTY_STRING}
              </span>
            </div>
            {(execution.errorMessage || execution.skipReason) && (
              <pre className="error">
                {execution.errorMessage || execution.skipReason}
              </pre>
            )}
            {(execution.listStep || []).map((step: IPipelineExecutionStep) => (
              <StepBlock key={step.id} step={step} translate={translate} />
            ))}
          </ExecutionDetailWrapper>
        )}
      </Drawer>

      <ModalConfigLog
        isModalOpen={isConfigModalOpen}
        setModalOpen={setConfigModalOpen}
      />
      <ModalRunPipeline
        isModalOpen={isRunModalOpen}
        setModalOpen={setRunModalOpen}
        pipeline={pipelineToRun}
        presetCampaignId={campaignIdToRun}
        isRerun
      />
    </HistoryPageWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listExecution: state?.PipelineExecution?.listExecution,
    totalData: state?.PipelineExecution?.totalData,
    pageSize: state?.PipelineExecution?.pageSize,
    listPipeline: state?.Pipeline?.listPipeline,
  }),
  { actSetPipelineExecutionPageSize },
)(History);
