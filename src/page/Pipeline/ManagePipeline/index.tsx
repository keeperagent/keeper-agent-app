import { useEffect, useState, useMemo, ComponentType } from "react";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import {
  Button,
  PaginationProps,
  Table,
  Tooltip,
  Popconfirm,
  Select,
  Progress,
} from "antd";
import { connect } from "react-redux";
import { useNavigate } from "react-router-dom";
import { IPipeline, ISorter, IRunningWorkflow } from "@/electron/type";
import { formatTime, trimText } from "@/service/util";
import { DeleteButton } from "@/component/Button";
import { SearchInput, TotalData, AnimatedNumber } from "@/component";
import { RootState } from "@/redux/store";
import {
  actSetModalOpen,
  actSaveSelectedPipeline,
  actSetSortField,
  actSetPageSize,
} from "@/redux/pipeline";
import {
  useDeletePipeline,
  useDuplicatePipeline,
  useGetListPipeline,
  useGetListRunningWorkflow,
  useStopPipeline,
  useGetPipelineProgress,
  useTranslation,
} from "@/hook";
import {
  EditIcon,
  CopyBoldIcon,
  PlayIcon,
  StopIcon,
  EyeOpenIcon,
  DownArrowIcon,
  UpArrowIcon,
} from "@/component/Icon";
import { EMPTY_STRING, TABLE_PAGE_OPTION } from "@/config/constant";
import { SORT_ORDER } from "@/electron/constant";
import {
  PageWrapper,
  LinkHoverWrapper,
  ExpandIconWrapper,
} from "@/page/Workflow/style";
import { IconWrapper, ExpandRowWrapper } from "./style";
import ModalPipeline from "./ModalPipeline";
import ModalRunPipeline from "./ModalRunPipeline";
import StepChain from "./StepChain";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;
let searchTimeOut: any = null;

const renderColumns = (
  onEditPipeline: (pipeline: IPipeline) => void,
  onDuplicatePipeline: (pipeline: IPipeline) => void,
  onRunPipeline: (pipeline: IPipeline) => void,
  onStopPipeline: (pipeline: IPipeline, campaignId: number) => void,
  onViewLog: (pipeline: IPipeline) => void,
  runningCampaignByPipelineId: Map<number, number>,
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
    dataIndex: "name",
    width: 400,
    render: (value: string, record: IPipeline) => (
      <LinkHoverWrapper onClick={() => onEditPipeline(record)}>
        <div className="name">
          <Highlighter
            textToHighlight={record?.name || EMPTY_STRING}
            searchWords={[searchText]}
            highlightClassName="highlight"
          />
        </div>

        <div className="note">
          <Highlighter
            textToHighlight={trimText(record?.note || "", 70)}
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
    width: 150,
    align: "center",
    render: (listStep: any[]) => (
      <AnimatedNumber value={listStep?.length || 0} />
    ),
  },
  {
    title: translate("pipeline.lastRun"),
    dataIndex: "lastRunAt",
    width: 210,
    render: (value: number) =>
      value ? formatTime(Number(value), locale) : EMPTY_STRING,
  },
  {
    title: translate("updatedAt"),
    dataIndex: "updateAt",
    width: 210,
    render: (value: number) => formatTime(Number(value), locale),
  },
  {
    title: "",
    width: 180,
    render: (text: any, record: IPipeline) => {
      const runningCampaignId = runningCampaignByPipelineId.get(record?.id!);
      const isRunning = runningCampaignId !== undefined;

      return (
        <IconWrapper>
          <Tooltip
            title={
              isRunning ? translate("pipeline.stop") : translate("pipeline.run")
            }
          >
            <div
              className="icon"
              onClick={() =>
                isRunning
                  ? onStopPipeline(record, runningCampaignId!)
                  : onRunPipeline(record)
              }
            >
              {isRunning ? <StopIcon /> : <PlayIcon />}
            </div>
          </Tooltip>

          <Tooltip title={translate("pipeline.viewLog")}>
            <div className="icon" onClick={() => onViewLog(record)}>
              <EyeOpenIcon />
            </div>
          </Tooltip>

          <Tooltip title={translate("pipeline.duplicate")}>
            <div className="icon" onClick={() => onDuplicatePipeline(record)}>
              <CopyBoldIcon />
            </div>
          </Tooltip>

          <Tooltip title={translate("pipeline.edit")}>
            <div className="icon" onClick={() => onEditPipeline(record)}>
              <EditIcon />
            </div>
          </Tooltip>
        </IconWrapper>
      );
    },
  },
];

const PROGRESS_POLL_MS = 2000;

const PipelineProgress = ({
  pipeline,
  campaignId,
}: {
  pipeline: IPipeline;
  campaignId: number;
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

const ManagePipeline = (props: any) => {
  const {
    totalData,
    listPipeline,
    sortField,
    listRunningWorkflow,
    isModalOpen,
    pageSize = TABLE_PAGE_OPTION[0],
  } = props;

  const { translate, locale } = useTranslation();
  const navigate = useNavigate();
  const [page, onSetPage] = useState(1);
  const [searchText, onSetSearchText] = useState("");
  const [isRunModalOpen, setRunModalOpen] = useState(false);
  const [pipelineToRun, setPipelineToRun] = useState<IPipeline | null>(null);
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

  const { getListPipeline, loading: getDataLoading } = useGetListPipeline();
  const {
    isSuccess,
    loading: isDeleteLoading,
    deletePipeline,
  } = useDeletePipeline();
  const { duplicatePipeline } = useDuplicatePipeline();
  const { getListRunningWorkflow } = useGetListRunningWorkflow();
  const { stopPipeline } = useStopPipeline();

  useEffect(() => {
    getListRunningWorkflow();
    const interval = setInterval(getListRunningWorkflow, 5000);
    return () => clearInterval(interval);
  }, []);

  const runningCampaignByPipelineId = useMemo(() => {
    const map = new Map<number, number>();
    (listRunningWorkflow || []).forEach((running: IRunningWorkflow) => {
      if (running.runId) {
        map.set(running.runId, running.campaignId);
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
    let text = `${translate("total")} ${totalData} ${translate("data")}`;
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

  const onRunPipeline = (pipeline: IPipeline) => {
    setPipelineToRun(pipeline);
    setRunModalOpen(true);
  };

  const onStopPipeline = (pipeline: IPipeline, campaignId: number) => {
    stopPipeline(pipeline.id!, campaignId);
  };

  const onViewLog = (pipeline: IPipeline) => {
    navigate(`/dashboard/schedule?mode=LOG&pipelineId=${pipeline.id}`);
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
      getListPipeline({ page, pageSize, searchText, sortBy: sortField });
    }, 200);
  }, [searchText, page, pageSize, sortField]);

  useEffect(() => {
    if (getDataLoading && shouldRefetch) {
      setShouldRefetch(false);
    }
  }, [getDataLoading, shouldRefetch]);

  useEffect(() => {
    if (shouldRefetch) {
      getListPipeline({ page, pageSize, searchText, sortBy: sortField });
    }
  }, [page, pageSize, searchText, sortField, shouldRefetch]);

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

  const onChangeSortField = (value: string) => {
    props?.actSetSortField({ field: value } as ISorter);
  };

  const onChangeSortOrder = (value: string) => {
    props?.actSetSortField({ order: value } as ISorter);
  };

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

  const expandedRowRender = (record: IPipeline) => {
    const campaignId = runningCampaignByPipelineId.get(record?.id!);
    return (
      <ExpandRowWrapper>
        {campaignId !== undefined && (
          <div style={{ marginBottom: "1rem" }}>
            <PipelineProgress pipeline={record} campaignId={campaignId} />
          </div>
        )}
        <StepChain listStep={record.listStep || []} />
      </ExpandRowWrapper>
    );
  };

  return (
    <PageWrapper>
      <div className="heading">
        <SearchInput
          onChange={onSetSearchText}
          value={searchText}
          placeholder={translate("button.search")}
          style={{ width: "27rem" }}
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
      </div>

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
          searchText,
          translate,
          locale,
        )}
        pagination={{
          total: totalData,
          pageSize,
          pageSizeOptions: TABLE_PAGE_OPTION,
          current: page,
          showSizeChanger: true,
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
        scroll={{ x: 1400, y: 700 }}
        loading={getDataLoading}
        onChange={onTableChange}
        size="middle"
      />

      <ModalPipeline />
      <ModalRunPipeline
        isModalOpen={isRunModalOpen}
        setModalOpen={setRunModalOpen}
        pipeline={pipelineToRun}
      />
    </PageWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listPipeline: state?.Pipeline?.listPipeline,
    totalData: state?.Pipeline?.totalData,
    sortField: state?.Pipeline?.sortField,
    pageSize: state?.Pipeline?.pageSize,
    isModalOpen: state?.Pipeline?.isModalOpen,
    listRunningWorkflow: state?.WorkflowRunner?.listRunningWorkflow || [],
  }),
  {
    actSetModalOpen,
    actSaveSelectedPipeline,
    actSetSortField,
    actSetPageSize,
  },
)(ManagePipeline);
