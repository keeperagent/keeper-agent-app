import {
  useCallback,
  useEffect,
  useState,
  useMemo,
  useRef,
  ComponentType,
} from "react";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import _ from "lodash";
import {
  Button,
  PaginationProps,
  Table,
  Select,
  Segmented,
  Popconfirm,
  ColorPicker,
} from "antd";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ICampaign,
  IPipeline,
  IRunningWorkflow,
  IWorkflow,
  ISorter,
} from "@/electron/type";
import { formatTime } from "@/service/util";
import { DeleteButton, IconButton, IconButtonGroup } from "@/component/Button";
import {
  SearchInput,
  TotalData,
  ModalCampaign,
  AnimatedNumber,
} from "@/component";
import { RootState } from "@/redux/store";
import {
  actSaveSelectedCampaign,
  actSetCurrentModalStep,
  actSetModalCampaignOpen,
  actSetSortField,
  actSetTableViewMode,
} from "@/redux/campaign";
import { actSetPageName } from "@/redux/layout";
import { actSetPageSize } from "@/redux/campaign";
import {
  useDeleteCampaign,
  useGetListCampaign,
  useTranslation,
  useUpdateCampaign,
  useGetListRunningWorkflow,
  useOnExecutionUpdated,
} from "@/hook";
import { useTableScrollHeight } from "@/hook/useTableScrollHeight";
import { TableFillWrapper } from "@/style/layout";
import {
  EditIcon,
  ScriptIcon,
  MixIcon,
  DownArrowIcon,
  UpArrowIcon,
  PlayOutlineIcon,
  ExpandLineIcon,
  CollapseLineIcon,
  LookupIcon,
} from "@/component/Icon";
import {
  EMPTY_STRING,
  CAMPAIGN_VIEW_MODE,
  TABLE_PAGE_OPTION,
  DEFAULT_COLOR_PICKER,
  COLORS,
  PAGE_SIZE_CHANGER,
} from "@/config/constant";
import { CAMPAIGN_STATUS, SORT_ORDER } from "@/electron/constant";
import ModalRunPipeline from "@/page/Pipeline/ManagePipeline/ModalRunPipeline";
import ListItemCell, { onShowFullText } from "@/component/ListItemCell";
import {
  StatusLabelWrapper,
  PageWrapper,
  ExpandRowWrapper,
  ExpandIconWrapper,
  OptionWrapper,
  IconWrapper,
  LinkHoverWrapper,
} from "./style";
import ModalDeleteProfile from "../ModalDeleteProfile";
import CampaignStats from "../CampaignStats";
import RunResult from "./RunResult";
import { getListRunTarget, renderListWorkflowTooltip } from "./util";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;

let searchTimeOut: any = null;

const TABLE_VIEW_MODE = {
  EXPAND_ROW: "EXPAND_ROW",
  COLLAPSE_ROW: "COLLAPSE_ROW",
};

const LIST_STATUS_OPTION = [
  { value: CAMPAIGN_STATUS.RUNNING, dotType: "running", textKey: "running" },
  {
    value: CAMPAIGN_STATUS.WAITING,
    dotType: "neutral",
    textKey: "campaign.waiting",
  },
  {
    value: CAMPAIGN_STATUS.PASSED,
    dotType: "passed",
    textKey: "campaign.allPassed",
  },
  {
    value: CAMPAIGN_STATUS.SOME_FAILED,
    dotType: "some-failed",
    textKey: "campaign.someFailed",
  },
  {
    value: CAMPAIGN_STATUS.FAILED,
    dotType: "failed",
    textKey: "campaign.failed",
  },
  {
    value: CAMPAIGN_STATUS.STOPPED,
    dotType: "neutral",
    textKey: "campaign.stopped",
  },
  {
    value: CAMPAIGN_STATUS.NO_RUN,
    dotType: "empty",
    textKey: "campaign.noRun",
  },
];

const renderColumns = (
  onEditCampaign: (campaign: ICampaign, step: number) => void,
  onViewProfile: (campaign: ICampaign) => void,
  onViewWorkflow: (campaign: ICampaign, workflowId: number) => void,
  searchText: string,
  translate: any,
  locale: string,
  onUpdateColor: (workflow: IWorkflow, color: string) => void,
  listRunningWorkflow: IRunningWorkflow[],
  onViewPipeline: (pipeline: IPipeline) => void,
  onViewHistory: (campaign: ICampaign) => void,
) => [
  {
    title: translate("indexTable"),
    dataIndex: "index",
    width: 60,
  },
  {
    title: "",
    dataIndex: "color",
    width: 60,
    align: "center",
    render: (color: string, record: IWorkflow) => (
      <ColorPicker
        size="small"
        trigger="hover"
        disabledAlpha
        value={color || DEFAULT_COLOR_PICKER}
        presets={[{ label: translate("presetColors"), colors: COLORS }]}
        onChangeComplete={(value) => onUpdateColor(record, value.toHexString())}
      />
    ),
  },
  {
    title: translate("campaign.name"),
    dataIndex: "name",
    width: 300,
    render: (value: string, record: ICampaign) => (
      <LinkHoverWrapper onClick={() => onViewProfile(record)}>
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
    title: translate("campaign.workflow"),
    dataIndex: "listWorkflow",
    width: 300,
    render: (_value: unknown, record: ICampaign) => (
      <ListItemCell
        listItem={getListRunTarget(
          record,
          onViewWorkflow,
          onViewPipeline,
          listRunningWorkflow,
        )}
      />
    ),
  },
  {
    title: translate("campaign.numberOfProfile"),
    dataIndex: "totalProfile",
    width: 130,
    render: (value: number) => <AnimatedNumber value={value || 0} />,
  },
  {
    title: translate("campaign.lastRun"),
    dataIndex: "lastRun",
    width: 200,
    render: (_value: unknown, record: ICampaign) => (
      <RunResult
        run={record?.lastRun}
        listRunning={_.filter(listRunningWorkflow, { campaignId: record?.id })}
      />
    ),
  },
  {
    title: "",
    render: (text: any, record: ICampaign) => (
      <IconButtonGroup>
        <IconButton
          title={translate("campaign.viewProfile")}
          icon={<MixIcon />}
          onClick={() => onViewProfile(record)}
        />

        {renderListWorkflowTooltip(
          record,
          onViewWorkflow,
          listRunningWorkflow,
          translate,
          <IconButton
            title={translate("campaign.viewWorkflow")}
            icon={<ScriptIcon />}
            disabled={!record?.listWorkflow?.length}
          />,
        )}

        <IconButton
          title={translate("pipelineHistory.viewHistory")}
          icon={<LookupIcon />}
          onClick={() => onViewHistory(record)}
        />

        <IconButton
          title={translate("button.edit")}
          icon={<EditIcon />}
          onClick={() => onEditCampaign(record, 0)}
        />
      </IconButtonGroup>
    ),
  },
];

const ManageCampaign = (props: any) => {
  const {
    totalData,
    listCampaign,
    sortField,
    tableViewMode,
    listRunningWorkflow,
    pageSize = TABLE_PAGE_OPTION[0],
  } = props;
  const intervalRef = useRef<any>(null);

  const [page, onSetPage] = useState(1);
  const [searchText, onSetSearchText] = useState("");
  const [status, setStatus] = useState<CAMPAIGN_STATUS | undefined>(undefined);
  const { tableSectionRef, scrollHeight: tableScrollHeight } =
    useTableScrollHeight({ deps: [totalData], bottomSpacingPx: 60 });
  const [selectedRowKeys, onSetSelectedRowKeys] = useState([]);
  const [expandedRowKeys, setExpanedRowKeys] = useState<any[]>([]);
  const [isModalDeleteProfileOpen, setModalDeleteProfileOpen] = useState(false);
  const [isRunPipelineModalOpen, setRunPipelineModalOpen] = useState(false);
  const [pipelineToRun, setPipelineToRun] = useState<IPipeline | null>(null);
  const [campaignIdToRun, setCampaignIdToRun] = useState<number | undefined>(
    undefined,
  );

  const location = useLocation();
  const navigate = useNavigate();
  const { translate, locale } = useTranslation();
  const { pathname } = location;

  useEffect(() => {
    props?.actSetPageName(translate("sidebar.campaign"));
  }, [translate]);

  const listSortField = useMemo(
    () => [
      {
        label: translate("campaign.lastRun"),
        value: "lastRun",
      },
      {
        label: translate("campaign.name"),
        value: "name",
      },
      {
        label: translate("color"),
        value: "color",
      },
      {
        label: translate("createdAt"),
        value: "createAt",
      },
      {
        label: translate("updatedAt"),
        value: "updateAt",
      },
    ],
    [translate],
  );

  const listStatus = useMemo(
    () =>
      LIST_STATUS_OPTION.map(({ value, dotType, textKey }) => ({
        value,
        label: (
          <StatusLabelWrapper>
            <span className={`dot ${dotType}`} />
            {translate(textKey)}
          </StatusLabelWrapper>
        ),
      })),
    [translate],
  );

  const listSortOrder = useMemo(
    () => [
      {
        label: translate("ascending"),
        value: SORT_ORDER.ASC,
      },
      {
        label: translate("descending"),
        value: SORT_ORDER.DESC,
      },
    ],
    [translate],
  );

  const { getListCampaign, loading: getDataLoading } = useGetListCampaign();
  const { updateCampaign } = useUpdateCampaign();
  const {
    isSuccess,
    loading: isDeleteLoading,
    deleteCampaign,
  } = useDeleteCampaign();
  const { getListRunningWorkflow } = useGetListRunningWorkflow();

  useEffect(() => {
    getListRunningWorkflow();

    clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      getListRunningWorkflow();
    }, 15000);

    return () => {
      clearInterval(intervalRef.current);
    };
  }, []);

  const dataSource: any[] = useMemo(() => {
    return listCampaign?.map((campaign: ICampaign, index: number) => ({
      ...campaign,
      index: (page - 1) * pageSize + index + 1,
    }));
  }, [listCampaign, page, pageSize]);

  const onChangeViewMode = (value: string | number) => {
    props?.actSetTableViewMode(value?.toString());
  };

  useEffect(() => {
    if (tableViewMode === TABLE_VIEW_MODE.COLLAPSE_ROW) {
      setExpanedRowKeys([]);
    } else if (tableViewMode === TABLE_VIEW_MODE.EXPAND_ROW) {
      setExpanedRowKeys(dataSource?.map((data: any) => data?.id!) || []);
    }
  }, [tableViewMode, dataSource]);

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

  const onEditCampaign = (campaign: ICampaign) => {
    props?.actSaveSelectedCampaign(campaign);
    props?.actSetModalCampaignOpen(true);
    props?.actSetCurrentModalStep(0);
  };

  const oCreateCampaign = () => {
    props?.actSaveSelectedCampaign(null);
    props?.actSetModalCampaignOpen(true);
  };

  const onDeleteCampaignGroup = () => {
    deleteCampaign(selectedRowKeys);
  };

  useEffect(() => {
    clearTimeout(searchTimeOut);
    searchTimeOut = setTimeout(() => {
      getListCampaign({ page, pageSize, searchText, sortField, status });
    }, 200);
  }, [searchText, page, pageSize, sortField, status]);

  const listQueryRef = useRef({
    page,
    pageSize,
    searchText,
    sortField,
    status,
  });
  listQueryRef.current = {
    page,
    pageSize,
    searchText,
    sortField,
    status,
  };

  // a run started, progressed or finished: reload the list with the current filters
  const onExecutionUpdated = useCallback(() => {
    getListCampaign(listQueryRef.current);
  }, []);
  useOnExecutionUpdated(onExecutionUpdated);

  useEffect(() => {
    if (!isDeleteLoading && isSuccess) {
      onSetSelectedRowKeys([]);
      setTimeout(() => {
        getListCampaign({ page, pageSize, searchText, sortField, status });
      }, 1700);
    }
  }, [
    isDeleteLoading,
    isSuccess,
    page,
    pageSize,
    sortField,
    searchText,
    status,
  ]);

  useEffect(() => {
    if (isDeleteLoading) {
      setModalDeleteProfileOpen(true);
    }
  }, [isDeleteLoading]);

  const onViewProfile = (campaign: ICampaign) => {
    navigate(
      `${pathname}?campaignId=${campaign?.id}&mode=${CAMPAIGN_VIEW_MODE.VIEW_PROFILE}`,
    );
  };

  const onViewWorkflow = (campaign: ICampaign, workflowId: number) => {
    navigate(
      `${pathname}?campaignId=${campaign?.id}&workflowId=${workflowId}&mode=${CAMPAIGN_VIEW_MODE.VIEW_WORKFLOW}`,
    );
  };

  const onViewHistory = (campaign: ICampaign) => {
    navigate(`/dashboard/pipeline?mode=HISTORY&campaignId=${campaign?.id}`);
  };

  const onViewPipeline = (pipeline: IPipeline) => {
    navigate(`/dashboard/pipeline?pipelineId=${pipeline?.id}`);
  };

  const onRunPipeline = (campaign: ICampaign, pipeline: IPipeline) => {
    setPipelineToRun(pipeline);
    setCampaignIdToRun(campaign?.id);
    setRunPipelineModalOpen(true);
  };

  const renderPipelineRow = (
    campaign: ICampaign,
    pipeline: IPipeline,
    index: number,
  ) => {
    return (
      <div className="value script" key={pipeline?.id}>
        <IconButton
          style={{ marginRight: "0.7rem", marginTop: "0.3rem" }}
          title={translate("campaign.runPipeline")}
          icon={<PlayOutlineIcon />}
          onClick={() => onRunPipeline(campaign, pipeline)}
        />

        <OptionWrapper
          className="detail"
          onClick={() => onViewPipeline(pipeline)}
        >
          <div className="name">
            {index + 1}. {pipeline?.name}
          </div>
          <div className="description">{pipeline?.note || EMPTY_STRING}</div>
        </OptionWrapper>

        <div className="last-run">
          <RunResult
            run={pipeline?.lastRun}
            listRunning={_.filter(listRunningWorkflow, {
              campaignId: campaign?.id,
              pipelineId: pipeline?.id,
            })}
            isDetail
          />
        </div>

        <IconButton
          style={{ marginLeft: "0.7rem", marginTop: "0.3rem" }}
          title={translate("pipelineHistory.viewHistory")}
          icon={<LookupIcon />}
          onClick={() =>
            navigate(
              `/dashboard/pipeline?mode=HISTORY&pipelineId=${pipeline?.id}&campaignId=${campaign?.id}`,
            )
          }
        />
      </div>
    );
  };

  const expandedRowRender = (campaign: ICampaign) => {
    return (
      <ExpandRowWrapper>
        <div className="info">
          {campaign?.profileGroup?.name &&
            campaign.profileGroup.name !== campaign?.name && (
              <div className="item">
                <div className="label">{`${translate("profile.profile")}:`}</div>
                <div className="value">
                  <IconButton
                    style={{ marginRight: "0.7rem", marginTop: "0.3rem" }}
                    title={translate("campaign.viewProfile")}
                    icon={<MixIcon />}
                    onClick={() => onViewProfile(campaign)}
                  />

                  <OptionWrapper onClick={() => onViewProfile(campaign)}>
                    <div className="name">{campaign?.profileGroup?.name}</div>
                    <div className="description">
                      {campaign?.profileGroup?.note || EMPTY_STRING}
                    </div>
                  </OptionWrapper>
                </div>
              </div>
            )}

          {campaign?.listWorkflow && campaign?.listWorkflow?.length > 0 && (
            <div className="item">
              <div className="label">{translate("campaign.workflow")}:</div>

              {campaign?.listWorkflow?.map(
                (workflow: IWorkflow, index: number) => (
                  <div className="value script" key={index}>
                    <IconButton
                      style={{ marginRight: "0.7rem", marginTop: "0.3rem" }}
                      title={translate("campaign.viewWorkflow")}
                      icon={<ScriptIcon />}
                      onClick={() => onViewWorkflow(campaign, workflow?.id!)}
                    />

                    <OptionWrapper className="detail">
                      <div
                        className="name"
                        onClick={() => onViewWorkflow(campaign, workflow?.id!)}
                      >
                        {index + 1}. {workflow?.name}
                      </div>

                      <div
                        className="description"
                        onClick={() => onViewWorkflow(campaign, workflow?.id!)}
                      >
                        {workflow?.note || EMPTY_STRING}
                      </div>
                    </OptionWrapper>

                    <div className="last-run">
                      <RunResult
                        run={workflow?.lastRun}
                        listRunning={_.filter(listRunningWorkflow, {
                          campaignId: campaign?.id,
                          workflowId: workflow?.id,
                        })}
                        isDetail
                      />
                    </div>
                  </div>
                ),
              )}
            </div>
          )}

          {campaign?.listPipeline && campaign?.listPipeline?.length > 0 && (
            <div className="item">
              <div className="label">{translate("campaign.pipeline")}:</div>

              {campaign?.listPipeline?.map(
                (pipeline: IPipeline, index: number) =>
                  renderPipelineRow(campaign, pipeline, index),
              )}
            </div>
          )}
        </div>

        <div className="date">
          {translate("createAt")}:{" "}
          {formatTime(Number(campaign?.createAt), locale)}
          {" · "}
          {translate("updateAt")}:{" "}
          {formatTime(Number(campaign?.updateAt), locale)}
        </div>
      </ExpandRowWrapper>
    );
  };

  const handleExpand = (expanded: boolean, record: any) => {
    setExpanedRowKeys(
      expanded
        ? expandedRowKeys.filter((rowId: any) => rowId !== record?.id)
        : [...expandedRowKeys, record?.id],
    );
  };

  const renderExpandIcon = ({ expanded, record }: any) => {
    return expanded ? (
      <ExpandIconWrapper onClick={(_e: any) => handleExpand(expanded, record)}>
        <DownArrowIcon />
      </ExpandIconWrapper>
    ) : (
      <ExpandIconWrapper onClick={(_e: any) => handleExpand(expanded, record)}>
        <UpArrowIcon />
      </ExpandIconWrapper>
    );
  };

  const onUpdateColor = (campaign: ICampaign, color: string) => {
    updateCampaign({ ...campaign, color });
  };

  const onChangeStatus = (value?: CAMPAIGN_STATUS) => {
    setStatus(value);
    onSetPage(1);
  };

  const onChangeSortField = (value: string) => {
    props?.actSetSortField({ field: value } as ISorter);
  };

  const onChangeSortOrder = (value: string) => {
    props?.actSetSortField({ order: value } as ISorter);
  };

  return (
    <PageWrapper>
      <title>{translate("sidebar.campaign")}</title>

      <CampaignStats />

      <div className="heading">
        <SearchInput
          onChange={onSetSearchText}
          value={searchText}
          placeholder={translate("button.search")}
          style={{ width: "30rem" }}
        />

        <Select
          className="custom-select"
          placeholder={translate("status")}
          allowClear
          size="large"
          options={listStatus}
          style={{ marginLeft: "var(--margin-left)", width: "15rem" }}
          listHeight={320}
          value={status || null}
          onChange={onChangeStatus}
        />

        <Select
          className="custom-select"
          placeholder={translate("sortBy")}
          allowClear
          size="large"
          options={listSortField}
          style={{ marginLeft: "var(--margin-left)", width: "15rem" }}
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
            width: "15rem",
          }}
          value={sortField?.order || null}
          onChange={onChangeSortOrder}
          loading={getDataLoading}
        />

        <Segmented
          style={{ marginLeft: "var(--margin-left)", marginRight: "auto" }}
          options={[
            {
              value: TABLE_VIEW_MODE.COLLAPSE_ROW,
              icon: (
                <IconWrapper>
                  <CollapseLineIcon />
                </IconWrapper>
              ),
            },
            {
              value: TABLE_VIEW_MODE.EXPAND_ROW,
              icon: (
                <IconWrapper>
                  <ExpandLineIcon />
                </IconWrapper>
              ),
            },
          ]}
          value={tableViewMode || TABLE_VIEW_MODE.COLLAPSE_ROW}
          onChange={onChangeViewMode}
          size="large"
        />

        <Button
          type="primary"
          style={{ marginRight: "var(--margin-right)" }}
          onClick={oCreateCampaign}
        >
          {translate("button.createNew")}
        </Button>

        <Popconfirm
          title={
            <span
              style={{
                width: "30rem",
                display: "block",
              }}
            >
              {translate("confirmDelete")}
            </span>
          }
          onConfirm={onDeleteCampaignGroup}
          placement="left"
          disabled={selectedRowKeys?.length === 0}
        >
          <span>
            <DeleteButton
              text={translate("button.delete")}
              disabled={selectedRowKeys?.length === 0}
            />
          </span>
        </Popconfirm>
      </div>

      <TableFillWrapper ref={tableSectionRef} style={{ width: "100%" }}>
        <Table
          virtual
          rowSelection={rowSelection}
          rowKey={(data) => data?.id!}
          dataSource={dataSource}
          // @ts-ignore
          columns={renderColumns(
            onEditCampaign,
            onViewProfile,
            onViewWorkflow,
            searchText,
            translate,
            locale,
            onUpdateColor,
            listRunningWorkflow,
            onViewPipeline,
            onViewHistory,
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
            expandedRowKeys,
            columnWidth: 30,
          }}
          scroll={{ x: 1290, y: tableScrollHeight }}
          loading={getDataLoading}
          onChange={onTableChange}
          size="middle"
        />
      </TableFillWrapper>
      <ModalCampaign isFromWorkflowView={false} />
      <ModalRunPipeline
        isModalOpen={isRunPipelineModalOpen}
        setModalOpen={setRunPipelineModalOpen}
        pipeline={pipelineToRun}
        presetCampaignId={campaignIdToRun}
      />
      <ModalDeleteProfile
        isModalOpen={isModalDeleteProfileOpen}
        setModalOpen={setModalDeleteProfileOpen}
        isDeleteCampaign={true}
      />
    </PageWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listCampaign: state?.Campaign?.listCampaign,
    totalData: state?.Campaign?.totalData,
    sortField: state?.Campaign?.sortField,
    tableViewMode: state?.Campaign?.tableViewMode,
    listRunningWorkflow: state?.WorkflowRunner?.listRunningWorkflow,
    pageSize: state?.Campaign?.pageSize,
  }),
  {
    actSaveSelectedCampaign,
    actSetCurrentModalStep,
    actSetModalCampaignOpen,
    actSetPageName,
    actSetSortField,
    actSetTableViewMode,
    actSetPageSize,
  },
)(ManageCampaign);
