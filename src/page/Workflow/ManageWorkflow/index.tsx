import {
  useCallback,
  useEffect,
  useState,
  useMemo,
  useRef,
  ComponentType,
} from "react";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import qs from "qs";
import _ from "lodash";
import dayjs from "dayjs";
import {
  Button,
  PaginationProps,
  Table,
  Popconfirm,
  Select,
  ColorPicker,
  Empty,
  Pagination,
  Segmented,
  Spin,
} from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import { connect } from "react-redux";
import {
  IRunningWorkflow,
  IWorkflow,
  IWorkflowGroup,
  ISorter,
} from "@/electron/type";
import type { IpcGetListWorkflowPayload } from "@/electron/ipcTypes";
import { formatTime } from "@/service/util";
import {
  DeleteButton,
  UploadButton,
  IconButton,
  IconButtonGroup,
} from "@/component/Button";
import {
  SearchInput,
  TotalData,
  ListItemCell,
  RunResult,
  RunStatusSelect,
} from "@/component";
import { onShowFullText } from "@/component/ListItemCell";
import { useTableScrollHeight } from "@/hook/useTableScrollHeight";
import { TableFillWrapper } from "@/style/layout";
import TabAction from "@/component/TabAction";
import { RootState } from "@/redux/store";
import {
  actSaveSelectedWorkflow,
  actSetSortField,
  actSetPageSize,
  actSetIsCardView,
} from "@/redux/workflow";
import { actSaveSelectedCampaign } from "@/redux/campaign";
import {
  useDeleteWorkflow,
  useGetListWorkflow,
  useGetListWorkflowGroup,
  useTranslation,
  useCreateWorkflow,
  useUpdateWorkflow,
  useGetListRunningWorkflow,
  useOnExecutionUpdated,
} from "@/hook";
import {
  EditIcon,
  ScriptIcon,
  CopyIcon,
  DownArrowIcon,
  UpArrowIcon,
  ListIcon,
  GridIcon,
} from "@/component/Icon";
import {
  EMPTY_STRING,
  TABLE_PAGE_OPTION,
  DEFAULT_COLOR_PICKER,
  COLORS,
  PAGE_SIZE_CHANGER,
} from "@/config/constant";
import { CAMPAIGN_STATUS, SORT_ORDER } from "@/electron/constant";
import {
  PageWrapper,
  LinkHoverWrapper,
  ExpandRowWrapper,
  ExpandIconWrapper,
} from "../style";
import ModalWorkflow from "../ModalWorkflow";
import ModalImportWorkflow from "../ModalImportWorkflow";
import ModalExportWorkflow from "../ModalExportWorkflow";
import { LIST_VIEW_MODE, VIEW_MODE } from "../constant";
import WorkflowCard from "./WorkflowCard";
import { CardViewWrapper, ViewIconWrapper } from "./style";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;
let searchTimeOut: any = null;
let searchWorkflowGroupTimeOut: any = null;

const renderColumns = (
  onViewWorkflow: (workflow: IWorkflow) => void,
  onDuplicateWorkflow: (workflow: IWorkflow) => void,
  onEditWorkflow: (workflow: IWorkflow) => void,
  searchText: string,
  translate: any,
  locale: string,
  onUpdateColor: (workflow: IWorkflow, color: string) => void,
  listRunningWorkflow: IRunningWorkflow[],
) => [
  {
    title: translate("indexTable"),
    dataIndex: "index",
    width: 70,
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
    title: translate("workflow.name"),
    dataIndex: "name", // no width: it takes all the space that is left
    render: (value: string, record: IWorkflow) => (
      <LinkHoverWrapper onClick={() => onEditWorkflow(record)}>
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
    title: translate("workflow.workflowGroup"),
    dataIndex: "group",
    width: 250,
    render: (value: any) => value?.name || EMPTY_STRING,
  },
  {
    title: translate("usedByCampaign"),
    dataIndex: "totalUsed",
    width: 220,
    render: (_value: unknown, record: IWorkflow) => (
      <ListItemCell
        listItem={(record?.listCampaign || []).map((campaign) => ({
          key: campaign.id!,
          name: campaign.name,
          description: formatTime(Number(campaign.createAt), locale),
          link: `/dashboard/campaign?campaignId=${campaign.id}&workflowId=${record?.id}&mode=VIEW_WORKFLOW`,
        }))}
      />
    ),
  },
  {
    title: translate("campaign.lastRun"),
    dataIndex: "lastRun",
    width: 230,
    render: (_value: unknown, record: IWorkflow) => (
      <RunResult
        run={record?.lastRun}
        listRunning={_.filter(listRunningWorkflow, { workflowId: record?.id })}
      />
    ),
  },
  {
    title: "",
    width: 130,
    render: (text: any, record: any) => (
      <IconButtonGroup>
        <IconButton
          title={translate("workflow.duplicate")}
          icon={<CopyIcon />}
          onClick={() => onDuplicateWorkflow(record)}
        />
        <IconButton
          title={translate("workflow.viewWorkflow")}
          icon={<ScriptIcon />}
          onClick={() => onEditWorkflow(record)}
        />
        <IconButton
          title={translate("workflow.setting")}
          icon={<EditIcon />}
          onClick={() => onViewWorkflow(record)}
        />
      </IconButtonGroup>
    ),
  },
];

const PAGE_SIZE = 1000;

const ManageWorkflow = (props: any) => {
  const {
    totalData,
    listWorkflow,
    listWorkflowGroup,
    sortField,
    pageSize = TABLE_PAGE_OPTION[0],
    isCardView,
    listRunningWorkflow,
  } = props;
  const { tableSectionRef, scrollHeight: tableScrollHeight } =
    useTableScrollHeight({
      deps: [totalData, isCardView],
      bottomSpacingPx: 60,
    });

  const { translate, locale } = useTranslation();
  const [page, onSetPage] = useState(1);
  const [searchText, onSetSearchText] = useState("");
  const [status, setStatus] = useState<CAMPAIGN_STATUS | undefined>(undefined);
  const [isModalOpen, setModalOpen] = useState(false);
  const [isBtnLoading, setBtnLoading] = useState(false);
  const [selectedRowKeys, onSetSelectedRowKeys] = useState<number[]>([]);
  const [isModalImportOpen, setModalImportOpen] = useState(false);
  const [isModalExportOpen, setModalExportOpen] = useState(false);
  const [listExportId, setListExportId] = useState<number[]>([]);
  const [listDeletingId, setListDeletingId] = useState<number[]>([]);
  const [shouldRefetch, setShouldRefetch] = useState(false);

  const listSortField = useMemo(
    () => [
      {
        label: translate("campaign.lastRun"),
        value: "lastRun",
      },
      {
        label: translate("workflow.name"),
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

  const location = useLocation();
  const navigate = useNavigate();
  const { pathname, search } = location;
  const { group } = qs.parse(search, { ignoreQueryPrefix: true });
  const parsedGroupId = Number(group);
  const groupId = Number.isFinite(parsedGroupId) ? parsedGroupId : undefined;

  const {
    getListWorkflow,
    loading: getDataLoading,
    reloadListWorkflow,
  } = useGetListWorkflow();
  const { getListWorkflowGroup, loading: isGroupSelectLoading } =
    useGetListWorkflowGroup();
  const {
    isSuccess,
    loading: isDeleteLoading,
    deleteWorkflow,
  } = useDeleteWorkflow();
  const { createWorkflow } = useCreateWorkflow();
  const { updateWorkflow } = useUpdateWorkflow();
  const { getListRunningWorkflow } = useGetListRunningWorkflow();

  useEffect(() => {
    getListRunningWorkflow();
    const interval = setInterval(getListRunningWorkflow, 15000);
    return () => {
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    props?.actSaveSelectedCampaign(null);
  }, []);

  useEffect(() => {
    getListWorkflowGroup({ page: 1, pageSize: PAGE_SIZE });
  }, []);

  const onChangeWorkflowGroup = (newGroupId: number) => {
    onSetSelectedRowKeys([]);
    navigate(
      newGroupId
        ? `${pathname}?group=${newGroupId}&mode=${VIEW_MODE.WORKFLOW}`
        : `${pathname}?mode=${VIEW_MODE.WORKFLOW}`,
    );
  };

  const onSearchWorkflowGroup = (text: string) => {
    if (searchWorkflowGroupTimeOut) {
      clearTimeout(searchWorkflowGroupTimeOut);
    }
    searchWorkflowGroupTimeOut = setTimeout(() => {
      getListWorkflowGroup({ page: 1, pageSize: PAGE_SIZE, searchText: text });
    }, 200);
  };

  const dataSource: any[] = useMemo(() => {
    return listWorkflow?.map((workflow: IWorkflow, index: number) => ({
      ...workflow,
      index: (page - 1) * pageSize + index + 1,
    }));
  }, [listWorkflow, page, pageSize]);

  const onRowSelectionChange = (selectedKeys: any) => {
    onSetSelectedRowKeys(selectedKeys);
  };

  const onSelectCard = (workflowId: number, isSelected: boolean) => {
    const listOtherKey = selectedRowKeys.filter(
      (selectedKey) => selectedKey !== workflowId,
    );
    onRowSelectionChange(
      isSelected ? [...listOtherKey, workflowId] : listOtherKey,
    );
  };

  const onChangeListView = (value: string) => {
    props?.actSetIsCardView(value === LIST_VIEW_MODE.CARD);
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

  const onViewWorkflow = (workflow: IWorkflow) => {
    props?.actSaveSelectedWorkflow(workflow);
    setModalOpen(true);
  };

  const onDuplicateWorkflow = async (workflow: IWorkflow) => {
    let newWorkflow = _.pick(workflow, [
      "name",
      "note",
      "groupId",
      "data",
      "numberOfThread",
      "numberOfRound",
      "color",
      "listVariable",
    ]);
    newWorkflow = {
      ...newWorkflow,
      name: `${newWorkflow?.name} - ${dayjs().format("DD-MM-YYYY HH:mm:ss")}`,
    };
    await createWorkflow(newWorkflow);
  };

  const onUpdateColor = async (workflow: IWorkflow, color: string) => {
    await updateWorkflow({ ...workflow, color });
  };

  const onEditWorkflow = (workflow: IWorkflow) => {
    navigate(`${pathname}?workflowId=${workflow?.id}`);
  };

  const onOpenModalWorkflow = () => {
    setModalOpen(true);
  };

  const onDeleteWorkflowGroup = () => {
    setBtnLoading(true);
    setListDeletingId(selectedRowKeys);
    deleteWorkflow(selectedRowKeys);
  };

  const onDeleteCard = (workflowId: number) => {
    setListDeletingId([workflowId]);
    deleteWorkflow([workflowId]);
  };

  useEffect(() => {
    clearTimeout(searchTimeOut);
    searchTimeOut = setTimeout(() => {
      getListWorkflow({
        page,
        pageSize,
        searchText,
        sortField,
        groupId,
        status,
      });
    }, 200);
  }, [searchText, page, pageSize, sortField, groupId, status]);

  const listQueryRef = useRef<IpcGetListWorkflowPayload | null>(null);
  listQueryRef.current = {
    page,
    pageSize,
    searchText,
    sortField,
    groupId,
    status,
  };

  // a run started, progressed or finished: reload the list with the current filters
  const onExecutionUpdated = useCallback(() => {
    reloadListWorkflow(listQueryRef.current!);
  }, []);
  useOnExecutionUpdated(onExecutionUpdated);

  useEffect(() => {
    if (getDataLoading && shouldRefetch) {
      setShouldRefetch(false);
    }
  }, [getDataLoading, shouldRefetch]);

  useEffect(() => {
    if (shouldRefetch) {
      getListWorkflow({
        page,
        pageSize,
        searchText,
        sortField,
        groupId,
        status,
      });
    }
  }, [page, pageSize, searchText, sortField, groupId, status, shouldRefetch]);

  useEffect(() => {
    if (!isDeleteLoading && isSuccess) {
      onSetSelectedRowKeys((listKey) =>
        listKey.filter((key) => !listDeletingId.includes(key)),
      );
      setShouldRefetch(true);

      setTimeout(() => {
        setBtnLoading(false);
      }, 3000);
    }
  }, [isDeleteLoading, isSuccess]);

  const onOpenModalImport = () => {
    setModalImportOpen(true);
  };

  const onOpenModalExport = (listWorkflowId: number[]) => {
    setListExportId(listWorkflowId);
    setModalExportOpen(true);
  };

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

  const expandedRowRender = (record: IWorkflow) => {
    return (
      <ExpandRowWrapper>
        <div className="date">
          <div className="item">
            <div className="label">{translate("createAt")}:</div>
            <div className="value">
              {formatTime(Number(record?.createAt), locale)}
            </div>
          </div>

          <div className="item">
            <div className="label">{translate("updateAt")}:</div>
            <div className="value">
              {formatTime(Number(record?.updateAt), locale)}
            </div>
          </div>
        </div>
      </ExpandRowWrapper>
    );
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

  const pagination: PaginationProps = {
    total: totalData,
    pageSize,
    pageSizeOptions: TABLE_PAGE_OPTION,
    current: page,
    showSizeChanger: PAGE_SIZE_CHANGER,
    size: "small",
    showTotal: onShowTotalData,
    locale: { items_per_page: `/ ${translate("page")}` },
  };

  const renderCardView = () => (
    <CardViewWrapper>
      <Spin spinning={getDataLoading}>
        {listWorkflow?.length === 0 && <Empty />}

        <div className={selectedRowKeys.length > 0 ? "grid selecting" : "grid"}>
          {listWorkflow?.map((workflow: IWorkflow) => (
            <WorkflowCard
              key={workflow?.id}
              workflow={workflow}
              searchText={searchText}
              isSelected={selectedRowKeys.includes(workflow?.id!)}
              onSelect={onSelectCard}
              onOpenEditor={onEditWorkflow}
              onOpenSetting={onViewWorkflow}
              onDuplicate={onDuplicateWorkflow}
              onExport={(workflowId) => onOpenModalExport([workflowId])}
              onDelete={onDeleteCard}
            />
          ))}
        </div>
      </Spin>

      <Pagination
        {...pagination}
        className="pagination"
        onChange={(current, newPageSize) =>
          onTableChange({ current, pageSize: newPageSize })
        }
      />
    </CardViewWrapper>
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
              value: LIST_VIEW_MODE.TABLE,
              icon: (
                <ViewIconWrapper>
                  <ListIcon />
                </ViewIconWrapper>
              ),
            },
            {
              value: LIST_VIEW_MODE.CARD,
              icon: (
                <ViewIconWrapper>
                  <GridIcon />
                </ViewIconWrapper>
              ),
            },
          ]}
          value={isCardView ? LIST_VIEW_MODE.CARD : LIST_VIEW_MODE.TABLE}
          onChange={onChangeListView}
          size="large"
          style={{ marginLeft: "var(--margin-left)" }}
        />

        <Select
          className="custom-select"
          placeholder={translate("workflow.selectWorkflowGroup")}
          allowClear
          size="large"
          options={listWorkflowGroup?.map((group: IWorkflowGroup) => ({
            label: group?.name,
            value: group?.id,
          }))}
          style={{ marginLeft: "var(--margin-left)", width: "18rem" }}
          value={groupId || null}
          onChange={onChangeWorkflowGroup}
          showSearch
          onSearch={onSearchWorkflowGroup}
          filterOption={false}
          loading={isGroupSelectLoading}
        />

        <RunStatusSelect
          value={status}
          onChange={onChangeStatus}
          style={{ marginLeft: "var(--margin-left)", width: "15rem" }}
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
        <UploadButton
          text="Import"
          onClick={onOpenModalImport}
          isUploadButton={false}
          style={{ marginRight: "var(--margin-right)" }}
        />

        <UploadButton
          text="Export"
          onClick={() => onOpenModalExport(selectedRowKeys)}
          isUploadButton={true}
          style={{ marginRight: "var(--margin-right)" }}
        />

        <Button
          type="primary"
          style={{ marginRight: "var(--margin-right)" }}
          onClick={onOpenModalWorkflow}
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
              {translate("workflow.confirm.deleteGroupWorkflow")}
            </span>
          }
          onConfirm={onDeleteWorkflowGroup}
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

      {isCardView ? (
        renderCardView()
      ) : (
        <TableFillWrapper ref={tableSectionRef} style={{ width: "100%" }}>
          <Table
            virtual
            rowSelection={rowSelection}
            rowKey={(data) => data?.id!}
            dataSource={dataSource}
            // @ts-ignore
            columns={renderColumns(
              onViewWorkflow,
              onDuplicateWorkflow,
              onEditWorkflow,
              searchText,
              translate,
              locale,
              onUpdateColor,
              listRunningWorkflow,
            )}
            pagination={pagination}
            expandable={{
              expandedRowRender,
              expandIcon: renderExpandIcon,
              columnWidth: 30,
            }}
            scroll={{ x: 1300, y: tableScrollHeight }}
            loading={getDataLoading}
            onChange={onTableChange}
            size="middle"
          />
        </TableFillWrapper>
      )}

      <ModalWorkflow isModalOpen={isModalOpen} setModalOpen={setModalOpen} />
      <ModalImportWorkflow
        isModalOpen={isModalImportOpen}
        setModalOpen={setModalImportOpen}
        setShouldRefetch={setShouldRefetch}
      />
      <ModalExportWorkflow
        isModalOpen={isModalExportOpen}
        setModalOpen={setModalExportOpen}
        selectedRowKeys={listExportId}
      />
    </PageWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listWorkflow: state?.Workflow?.listWorkflow,
    listWorkflowGroup: state?.WorkflowGroup?.listWorkflowGroup,
    totalData: state?.Workflow?.totalData,
    sortField: state?.Workflow?.sortField,
    pageSize: state?.Workflow?.pageSize,
    isCardView: state?.Workflow?.isCardView,
    listRunningWorkflow: state?.WorkflowRunner?.listRunningWorkflow,
  }),
  {
    actSaveSelectedWorkflow,
    actSaveSelectedCampaign,
    actSetSortField,
    actSetPageSize,
    actSetIsCardView,
  },
)(ManageWorkflow);
