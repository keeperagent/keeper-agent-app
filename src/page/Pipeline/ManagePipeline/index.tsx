import {
  useCallback,
  useEffect,
  useState,
  useMemo,
  useRef,
  ComponentType,
} from "react";
import _ from "lodash";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import {
  Button,
  PaginationProps,
  Table,
  Tooltip,
  Popconfirm,
  Select,
  Segmented,
  Progress,
} from "antd";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import qs from "qs";
import {
  ICampaign,
  IPipeline,
  ISorter,
  IRunningWorkflow,
} from "@/electron/type";
import type { IpcGetListPipelinePayload } from "@/electron/ipcTypes";
import { formatTime, trimText } from "@/service/util";
import { DeleteButton, IconButton } from "@/component/Button";
import TabAction from "@/component/TabAction";
import {
  SearchInput,
  TotalData,
  AnimatedNumber,
  ListItemCell,
  RunResult,
  RecentRuns,
  RunStatusSelect,
} from "@/component";
import { onShowFullText } from "@/component/ListItemCell";
import { RootState } from "@/redux/store";
import {
  actSetModalOpen,
  actSaveSelectedPipeline,
  actSetTableViewMode,
  actSetSortField,
  actSetPageSize,
} from "@/redux/pipeline";
import {
  useDeletePipeline,
  useDuplicatePipeline,
  useGetListPipeline,
  useGetListRunningWorkflow,
  useGetListAgentProfile,
  useStopPipeline,
  useOpenPipelineById,
  useGetPipelineProgress,
  useOnExecutionUpdated,
  useTranslation,
} from "@/hook";
import {
  EditIcon,
  CopyIcon,
  PlayIcon,
  PlayOutlineIcon,
  StopOutlineIcon,
  EyeOpenIcon,
  DownArrowIcon,
  UpArrowIcon,
  CollapseLineIcon,
  ExpandLineIcon,
} from "@/component/Icon";
import {
  CAMPAIGN_VIEW_MODE,
  EMPTY_STRING,
  TABLE_PAGE_OPTION,
  PAGE_SIZE_CHANGER,
} from "@/config/constant";
import { CAMPAIGN_STATUS, SORT_ORDER } from "@/electron/constant";
import {
  PageWrapper,
  LinkHoverWrapper,
  ExpandIconWrapper,
} from "@/page/Workflow/style";
import { IconWrapper, ExpandRowWrapper, SegmentedIconWrapper } from "./style";
import ModalPipeline from "./ModalPipeline";
import ModalRunPipeline from "./ModalRunPipeline";
import StepChain from "./StepChain";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;
const LIST_HIDDEN_STATUS = [CAMPAIGN_STATUS.SOME_FAILED];

let searchTimeOut: any = null;

const TABLE_VIEW_MODE = {
  EXPAND_ROW: "EXPAND_ROW",
  COLLAPSE_ROW: "COLLAPSE_ROW",
};

const renderColumns = (
  onEditPipeline: (pipeline: IPipeline) => void,
  onDuplicatePipeline: (pipeline: IPipeline) => void,
  onRunPipeline: (pipeline: IPipeline) => void,
  onStopPipeline: (pipeline: IPipeline, campaignId: number) => void,
  onViewLog: (pipeline: IPipeline) => void,
  runningCampaignByPipelineId: Map<number, number>,
  listRunningWorkflow: IRunningWorkflow[],
  searchText: string,
  translate: any,
  locale: string,
) => [
  {
    title: translate("indexTable"),
    dataIndex: "index",
    width: 70,
  },
  {
    title: translate("pipeline.name"),
    dataIndex: "name", // no width: it takes all the space that is left
    render: (value: string, record: IPipeline) => (
      <LinkHoverWrapper onClick={() => onEditPipeline(record)}>
        <div className="name" onMouseEnter={onShowFullText}>
          <Highlighter
            textToHighlight={record?.name || EMPTY_STRING}
            searchWords={[searchText]}
            highlightClassName="highlight"
          />
        </div>

        <div className="note" onMouseEnter={onShowFullText}>
          <Highlighter
            textToHighlight={record?.note || ""}
            searchWords={[searchText]}
            highlightClassName="highlight"
          />
        </div>
      </LinkHoverWrapper>
    ),
  },
  {
    title: translate("pipeline.stepCount"),
    dataIndex: "listStep",
    width: 80,
    align: "center",
    render: (listStep: any[]) => (
      <AnimatedNumber value={listStep?.length || 0} />
    ),
  },
  {
    title: translate("usedBySchedule"),
    dataIndex: "listSchedule",
    width: 190,
    render: (_value: unknown, record: IPipeline) => (
      <ListItemCell
        listItem={(record?.listSchedule || []).map((schedule) => ({
          key: schedule.id!,
          name: schedule.name,
          description: formatTime(Number(schedule.createAt), locale),
          link: `/dashboard/schedule?scheduleId=${schedule.id}`,
        }))}
      />
    ),
  },
  {
    title: translate("pipeline.lastRun"),
    dataIndex: "lastRun",
    width: 220,
    render: (_value: unknown, record: IPipeline) => (
      <RunResult
        run={record?.lastRun}
        listRunning={_.filter(listRunningWorkflow, { pipelineId: record?.id })}
      />
    ),
  },
  {
    title: translate("pipeline.recentRuns"),
    dataIndex: "recentExecutions",
    width: 140,
    render: (_value: unknown, record: IPipeline) => (
      <RecentRuns
        listExecution={record?.recentExecutions || []}
        onClick={() => onViewLog(record)}
      />
    ),
  },
  {
    title: "",
    width: 160,
    render: (text: any, record: IPipeline) => {
      const runningCampaignId = runningCampaignByPipelineId.get(record?.id!);
      const isRunning = runningCampaignId !== undefined;

      return (
        <IconWrapper>
          <IconButton
            title={
              isRunning ? translate("pipeline.stop") : translate("pipeline.run")
            }
            icon={isRunning ? <StopOutlineIcon /> : <PlayOutlineIcon />}
            onClick={() =>
              isRunning
                ? onStopPipeline(record, runningCampaignId!)
                : onRunPipeline(record)
            }
          />
          <IconButton
            title={translate("pipeline.viewLog")}
            icon={<EyeOpenIcon />}
            onClick={() => onViewLog(record)}
          />
          <IconButton
            title={translate("pipeline.duplicate")}
            icon={<CopyIcon />}
            onClick={() => onDuplicatePipeline(record)}
          />
          <IconButton
            title={translate("pipeline.edit")}
            icon={<EditIcon />}
            onClick={() => onEditPipeline(record)}
          />
        </IconWrapper>
      );
    },
  },
];

const PROGRESS_POLL_MS = 2000;

const PipelineProgress = ({
  pipeline,
  campaignId,
  onCurrentStepChange,
}: {
  pipeline: IPipeline;
  campaignId: number;
  onCurrentStepChange?: (stepId?: number) => void;
}) => {
  const { translate } = useTranslation();
  const { getPipelineProgress, progress } = useGetPipelineProgress();

  useEffect(() => {
    getPipelineProgress(pipeline.id!, campaignId);
    const interval = setInterval(
      () => getPipelineProgress(pipeline.id!, campaignId),
      PROGRESS_POLL_MS,
    );
    return () => clearInterval(interval);
  }, [pipeline.id, campaignId]);

  useEffect(() => {
    onCurrentStepChange?.(progress?.currentStepId);
    return () => onCurrentStepChange?.(undefined);
  }, [progress?.currentStepId]);

  if (!progress) {
    return <div>{translate("pipeline.starting")}</div>;
  }

  const currentStep = (pipeline.listStep || []).find(
    (job) => job.id === progress.currentStepId,
  );
  const percent = Math.round(
    ((progress.stepIndex + 1) / Math.max(progress.totalSteps, 1)) * 100,
  );

  return (
    <div>
      <div className="step-label">
        {translate("pipeline.stepOf")
          .replace("{current}", String(progress.stepIndex + 1))
          .replace("{total}", String(progress.totalSteps))}
        {currentStep?.workflow?.name
          ? ` — ${currentStep.workflow.name}`
          : currentStep?.prompt
            ? ` — ${trimText(currentStep.prompt, 60)}`
            : ""}
      </div>
      <Progress percent={percent} size="small" status="active" />
    </div>
  );
};

const ExpandedPipelineRow = ({
  record,
  campaignId,
  onRunOnCampaign,
}: {
  record: IPipeline;
  campaignId?: number;
  onRunOnCampaign: (pipeline: IPipeline, campaignId: number) => void;
}) => {
  const { translate, locale } = useTranslation();
  const navigate = useNavigate();
  const [currentStepId, setCurrentStepId] = useState<number | undefined>();

  const onViewCampaignProfile = (campaign: ICampaign) => {
    navigate(
      `/dashboard/campaign?campaignId=${campaign?.id}&mode=${CAMPAIGN_VIEW_MODE.VIEW_PROFILE}`,
    );
  };

  return (
    <ExpandRowWrapper>
      <div className="date">
        <div className="item">
          <div className="label">{`${translate("createAt")}:`}</div>
          <div className="value">
            {formatTime(Number(record?.createAt), locale)}
          </div>
        </div>

        <div className="item">
          <div className="label">{`${translate("updateAt")}:`}</div>
          <div className="value">
            {formatTime(Number(record?.updateAt), locale)}
          </div>
        </div>
      </div>

      {(record?.listCampaign || []).length > 0 && (
        <div className="linked-campaign">
          <div className="label">{`${translate("pipeline.linkedCampaigns")}:`}</div>
          {(record?.listCampaign || []).map((campaign: ICampaign) => (
            <div className="campaign-item" key={campaign?.id}>
              <Tooltip title={translate("pipeline.runOnCampaign")}>
                <div
                  className="icon"
                  onClick={() => onRunOnCampaign(record, campaign?.id!)}
                >
                  <PlayIcon />
                </div>
              </Tooltip>
              <div
                className="detail"
                onClick={() => onViewCampaignProfile(campaign)}
              >
                <div className="name">{campaign?.name}</div>
                <div className="description">
                  {campaign?.note || EMPTY_STRING}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {campaignId !== undefined && (
        <div style={{ marginBottom: "1rem" }}>
          <PipelineProgress
            pipeline={record}
            campaignId={campaignId}
            onCurrentStepChange={setCurrentStepId}
          />
        </div>
      )}
      <StepChain
        listStep={record.listStep || []}
        currentStepId={campaignId !== undefined ? currentStepId : undefined}
      />
    </ExpandRowWrapper>
  );
};

const ManagePipeline = (props: any) => {
  const {
    totalData,
    listPipeline,
    sortField,
    tableViewMode,
    listRunningWorkflow,
    isModalOpen,
    pageSize = TABLE_PAGE_OPTION[0],
  } = props;

  const { translate, locale } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { pipelineId } = qs.parse(location.search, {
    ignoreQueryPrefix: true,
  });
  const [page, onSetPage] = useState(1);
  const [status, setStatus] = useState<CAMPAIGN_STATUS | undefined>(undefined);
  const [searchText, onSetSearchText] = useState("");
  const [isRunModalOpen, setRunModalOpen] = useState(false);
  const [pipelineToRun, setPipelineToRun] = useState<IPipeline | null>(null);
  const [campaignIdToRun, setCampaignIdToRun] = useState<number | undefined>(
    undefined,
  );
  const [isBtnLoading, setBtnLoading] = useState(false);
  const [selectedRowKeys, onSetSelectedRowKeys] = useState([]);
  const [shouldRefetch, setShouldRefetch] = useState(false);
  const [expandedRowKeys, setExpandedRowKeys] = useState<number[]>([]);

  const listSortField = useMemo(
    () => [
      { label: translate("pipeline.name"), value: "name" },
      { label: translate("createdAt"), value: "createAt" },
      { label: translate("updatedAt"), value: "updateAt" },
    ],
    [translate],
  );

  const listSortOrder = useMemo(
    () => [
      { label: translate("ascending"), value: SORT_ORDER.ASC },
      { label: translate("descending"), value: SORT_ORDER.DESC },
    ],
    [translate],
  );

  const {
    getListPipeline,
    loading: getDataLoading,
    reloadListPipeline,
  } = useGetListPipeline();
  const {
    isSuccess,
    loading: isDeleteLoading,
    deletePipeline,
  } = useDeletePipeline();
  const { duplicatePipeline } = useDuplicatePipeline();
  const { getListRunningWorkflow } = useGetListRunningWorkflow();
  const { getListAgentProfile } = useGetListAgentProfile();
  const { stopPipeline } = useStopPipeline();
  const { openPipelineById } = useOpenPipelineById();

  useEffect(() => {
    getListRunningWorkflow();
    const interval = setInterval(getListRunningWorkflow, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    getListAgentProfile({ page: 1, pageSize: 999 });
  }, []);

  useEffect(() => {
    if (!pipelineId) {
      return;
    }
    const pipeline = listPipeline?.find(
      (item: IPipeline) => item.id === Number(pipelineId),
    );
    if (pipeline) {
      props?.actSaveSelectedPipeline(pipeline);
      props?.actSetModalOpen(true);
      navigate(location.pathname, { replace: true });
      return;
    }

    openPipelineById(Number(pipelineId));
    navigate(location.pathname, { replace: true });
  }, [pipelineId, listPipeline]);

  useEffect(() => {
    if (!tableViewMode) {
      props?.actSetTableViewMode(TABLE_VIEW_MODE.EXPAND_ROW);
    }
  }, [tableViewMode]);

  const runningCampaignByPipelineId = useMemo(() => {
    const map = new Map<number, number>();
    (listRunningWorkflow || []).forEach((running: IRunningWorkflow) => {
      if (running.pipelineId) {
        map.set(running.pipelineId, running.campaignId);
      }
    });
    return map;
  }, [listRunningWorkflow]);

  const dataSource: any[] = useMemo(() => {
    return listPipeline?.map((pipeline: IPipeline, index: number) => ({
      ...pipeline,
      index: (page - 1) * pageSize + index + 1,
    }));
  }, [listPipeline, page, pageSize]);

  const onRowSelectionChange = (selectedKeys: any) => {
    onSetSelectedRowKeys(selectedKeys);
  };

  const onShowTotalData = () => {
    let text = `${totalData} ${translate("data")}`;
    if (selectedRowKeys?.length > 0) {
      text += `. ${selectedRowKeys?.length} ${translate("data")} ${translate(
        "selected",
      )}`;
    }

    return <TotalData text={text} />;
  };

  const rowSelection = {
    selectedRowKeys,
    onChange: onRowSelectionChange,
    columnWidth: 50,
  };

  const onTableChange = (pagination?: PaginationProps) => {
    pagination?.current !== page && onSetPage(pagination?.current!);
    pagination?.pageSize !== pageSize &&
      props.actSetPageSize(pagination?.pageSize!);
  };

  const onEditPipeline = (pipeline: IPipeline) => {
    props?.actSaveSelectedPipeline(pipeline);
    props?.actSetModalOpen(true);
  };

  const onDuplicatePipeline = async (pipeline: IPipeline) => {
    await duplicatePipeline(pipeline?.id!);
    setShouldRefetch(true);
  };

  const onRunPipeline = (pipeline: IPipeline, campaignId?: number) => {
    setPipelineToRun(pipeline);
    setCampaignIdToRun(campaignId);
    setRunModalOpen(true);
  };

  const onStopPipeline = (pipeline: IPipeline, campaignId: number) => {
    stopPipeline(pipeline.id!, campaignId);
  };

  const onViewLog = (pipeline: IPipeline) => {
    navigate(`/dashboard/pipeline?mode=HISTORY&pipelineId=${pipeline.id}`);
  };

  const onOpenModalPipeline = () => {
    props?.actSetModalOpen(true);
  };

  const onDeletePipeline = () => {
    setBtnLoading(true);
    deletePipeline(selectedRowKeys);
  };

  useEffect(() => {
    clearTimeout(searchTimeOut);
    searchTimeOut = setTimeout(() => {
      getListPipeline({
        page,
        pageSize,
        searchText,
        sortBy: sortField,
        status,
      });
    }, 200);
  }, [searchText, page, pageSize, sortField, status]);

  const listQueryRef = useRef<IpcGetListPipelinePayload | null>(null);
  listQueryRef.current = {
    page,
    pageSize,
    searchText,
    sortBy: sortField,
    status,
  };

  const onExecutionUpdated = useCallback(() => {
    reloadListPipeline(listQueryRef.current!);
  }, []);
  useOnExecutionUpdated(onExecutionUpdated);

  useEffect(() => {
    if (getDataLoading && shouldRefetch) {
      setShouldRefetch(false);
    }
  }, [getDataLoading, shouldRefetch]);

  useEffect(() => {
    if (shouldRefetch) {
      getListPipeline({
        page,
        pageSize,
        searchText,
        sortBy: sortField,
        status,
      });
    }
  }, [page, pageSize, searchText, sortField, status, shouldRefetch]);

  useEffect(() => {
    if (!isDeleteLoading && isSuccess) {
      onSetSelectedRowKeys([]);
      setShouldRefetch(true);

      setTimeout(() => {
        setBtnLoading(false);
      }, 3000);
    }
  }, [isDeleteLoading, isSuccess]);

  useEffect(() => {
    if (!isModalOpen) {
      setShouldRefetch(true);
    }
  }, [isModalOpen]);

  const onChangeStatus = (value?: CAMPAIGN_STATUS) => {
    onSetSelectedRowKeys([]);
    setStatus(value);
    onSetPage(1);
  };

  const onChangeSortField = (value: string) => {
    props?.actSetSortField({ field: value } as ISorter);
  };

  const onChangeSortOrder = (value: string) => {
    props?.actSetSortField({ order: value } as ISorter);
  };

  const onChangeViewMode = (value: string | number) => {
    props?.actSetTableViewMode(value?.toString());
  };

  const pipelineIdKey = _.map(dataSource, "id").join(",");
  useEffect(() => {
    if (tableViewMode === TABLE_VIEW_MODE.COLLAPSE_ROW) {
      setExpandedRowKeys([]);
    } else if (tableViewMode === TABLE_VIEW_MODE.EXPAND_ROW) {
      setExpandedRowKeys(dataSource?.map((data: any) => data?.id!) || []);
    }
  }, [tableViewMode, pipelineIdKey]);

  const renderExpandIcon = ({ expanded, onExpand, record }: any) => {
    return expanded ? (
      <ExpandIconWrapper onClick={(e: any) => onExpand(record, e)}>
        <DownArrowIcon />
      </ExpandIconWrapper>
    ) : (
      <ExpandIconWrapper onClick={(e: any) => onExpand(record, e)}>
        <UpArrowIcon />
      </ExpandIconWrapper>
    );
  };

  const expandedRowRender = (record: IPipeline) => (
    <ExpandedPipelineRow
      record={record}
      campaignId={runningCampaignByPipelineId.get(record?.id!)}
      onRunOnCampaign={onRunPipeline}
    />
  );

  return (
    <PageWrapper>
      <div className="heading">
        <SearchInput
          onChange={onSetSearchText}
          value={searchText}
          placeholder={translate("button.search")}
          style={{ width: "27rem" }}
        />

        <Segmented
          options={[
            {
              value: TABLE_VIEW_MODE.COLLAPSE_ROW,
              icon: (
                <SegmentedIconWrapper>
                  <CollapseLineIcon />
                </SegmentedIconWrapper>
              ),
            },
            {
              value: TABLE_VIEW_MODE.EXPAND_ROW,
              icon: (
                <SegmentedIconWrapper>
                  <ExpandLineIcon />
                </SegmentedIconWrapper>
              ),
            },
          ]}
          value={tableViewMode}
          onChange={onChangeViewMode}
          size="large"
          style={{ marginLeft: "var(--margin-left)" }}
        />

        <RunStatusSelect
          value={status}
          onChange={onChangeStatus}
          style={{ marginLeft: "var(--margin-left)", width: "15rem" }}
          listHidden={LIST_HIDDEN_STATUS}
          passedText={translate("campaign.succeeded")}
        />

        <Select
          className="custom-select"
          placeholder={translate("sortBy")}
          allowClear
          size="large"
          options={listSortField}
          style={{ marginLeft: "var(--margin-left)", width: "14rem" }}
          value={sortField?.field || null}
          onChange={onChangeSortField}
          loading={getDataLoading}
        />

        <Select
          className="custom-select"
          placeholder={translate("sortOrder")}
          allowClear
          size="large"
          options={listSortOrder}
          style={{
            marginLeft: "var(--margin-left)",
            width: "14rem",
            marginRight: "auto",
          }}
          value={sortField?.order || null}
          onChange={onChangeSortOrder}
          loading={getDataLoading}
        />
      </div>

      <TabAction container={props?.actionContainer}>
        <Button
          type="primary"
          style={{ marginRight: "var(--margin-right)" }}
          onClick={onOpenModalPipeline}
        >
          {translate("button.createNew")}
        </Button>

        <Popconfirm
          title={
            <span style={{ width: "30rem", display: "block" }}>
              {translate("pipeline.confirmDelete")}
            </span>
          }
          onConfirm={onDeletePipeline}
          placement="left"
          disabled={selectedRowKeys?.length === 0}
        >
          <span>
            <DeleteButton
              text={translate("button.delete")}
              loading={isBtnLoading}
            />
          </span>
        </Popconfirm>
      </TabAction>

      <Table
        virtual
        rowSelection={rowSelection}
        rowKey={(data) => data?.id!}
        dataSource={dataSource}
        // @ts-ignore
        columns={renderColumns(
          onEditPipeline,
          onDuplicatePipeline,
          onRunPipeline,
          onStopPipeline,
          onViewLog,
          runningCampaignByPipelineId,
          listRunningWorkflow,
          searchText,
          translate,
          locale,
        )}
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
        expandable={{
          expandedRowRender,
          expandIcon: renderExpandIcon,
          columnWidth: 30,
          expandedRowKeys,
          onExpandedRowsChange: (keys) => setExpandedRowKeys(keys as number[]),
        }}
        scroll={{ x: 1200, y: 700 }}
        loading={getDataLoading}
        onChange={onTableChange}
        size="middle"
      />

      <ModalPipeline />
      <ModalRunPipeline
        isModalOpen={isRunModalOpen}
        setModalOpen={setRunModalOpen}
        pipeline={pipelineToRun}
        presetCampaignId={campaignIdToRun}
      />
    </PageWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listPipeline: state?.Pipeline?.listPipeline,
    totalData: state?.Pipeline?.totalData,
    sortField: state?.Pipeline?.sortField,
    tableViewMode: state?.Pipeline?.tableViewMode,
    pageSize: state?.Pipeline?.pageSize,
    isModalOpen: state?.Pipeline?.isModalOpen,
    listRunningWorkflow: state?.WorkflowRunner?.listRunningWorkflow || [],
  }),
  {
    actSetModalOpen,
    actSaveSelectedPipeline,
    actSetTableViewMode,
    actSetSortField,
    actSetPageSize,
  },
)(ManagePipeline);
