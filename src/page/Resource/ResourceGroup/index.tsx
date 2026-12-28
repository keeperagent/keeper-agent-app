import { useState, useEffect, useMemo, ComponentType } from "react";
import { Table, PaginationProps, Button, Popconfirm, Select } from "antd";
import { connect } from "react-redux";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import { useNavigate } from "react-router-dom";
import { formatTime } from "@/service/util";
import { DeleteButton, IconButton, IconButtonGroup } from "@/component/Button";
import TabAction from "@/component/TabAction";
import { SearchInput } from "@/component/Input";
import {
  EditIcon,
  EyeOpenIcon,
  DownArrowIcon,
  UpArrowIcon,
} from "@/component/Icon";
import { TotalData, AnimatedNumber, ListItemCell } from "@/component";
import { onShowFullText } from "@/component/ListItemCell";
import { RootState } from "@/redux/store";
import {
  useGetListResourceGroup,
  useDeleteResourceGroup,
  useTranslation,
  useTableScrollHeight,
  useListReset,
} from "@/hook";
import {
  actSaveSelectedResourceGroup,
  actSetSortField,
  actSetPageSize,
} from "@/redux/resourceGroup";
import { actSaveGetListResource } from "@/redux/resource";
import { IResourceGroup, ISorter } from "@/electron/type";
import {
  EMPTY_STRING,
  TABLE_PAGE_OPTION,
  PAGE_SIZE_CHANGER,
} from "@/config/constant";
import { SORT_ORDER } from "@/electron/constant";
import { VIEW_MODE as PROFILE_VIEW_MODE } from "@/page/Profile/constant";
import ModalResourceGroup from "./ModalResourceGroup";
import ColumnCell from "./ColumnCell";
import {
  PageWrapper,
  ExpandIconWrapper,
  ExpandRowWrapper,
  LinkHoverWrapper,
  TableSectionWrapper,
} from "./style";
import { VIEW_MODE } from "../constant";
import ResourceStats from "../ResourceStats";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;

let searchTimeOut: any = null;

const renderColumns = (
  onEditResourceGroup: (group: IResourceGroup) => void,
  onViewGroup: (groupID: number) => void,
  searchText: string,
  translate: any,
  locale: string,
) => [
  {
    title: translate("indexTable"),
    dataIndex: "index",
    width: "6%",
  },
  {
    title: translate("resourceGroup.name"),
    dataIndex: "name",
    width: "25%",
    render: (_value: string, record: IResourceGroup) => (
      <LinkHoverWrapper onClick={() => onViewGroup(record?.id!)}>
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
    title: translate("resourceGroup.columns"),
    dataIndex: "columns",
    width: "25%",
    render: (_value: unknown, record: IResourceGroup) => (
      <ColumnCell resourceGroup={record} />
    ),
  },
  {
    title: translate("resource.totalResource"),
    dataIndex: "totalResource",
    width: "12%",
    render: (value: number) => <AnimatedNumber value={value || 0} />,
  },
  {
    title: translate("usedByProfileGroup"),
    dataIndex: "totalUsed",
    width: "20%",
    render: (_value: unknown, record: IResourceGroup) => (
      <ListItemCell
        listItem={(record?.listProfileGroup || []).map((profileGroup) => ({
          key: profileGroup.id!,
          name: profileGroup.name,
          description: formatTime(Number(profileGroup.createAt), locale),
          link: `/dashboard/profile?group=${profileGroup.id}&mode=${PROFILE_VIEW_MODE.PROFILE}`,
        }))}
      />
    ),
  },
  {
    title: "",
    render: (text: any, record: IResourceGroup) => (
      <IconButtonGroup>
        <IconButton
          title={translate("view")}
          icon={<EyeOpenIcon />}
          onClick={() => onViewGroup(record?.id!)}
        />
        <IconButton
          title={translate("button.edit")}
          icon={<EditIcon />}
          onClick={() => onEditResourceGroup(record)}
        />
      </IconButtonGroup>
    ),
  },
];

const ResourceGroup = (props: any) => {
  const { translate, locale } = useTranslation();
  const {
    totalData,
    listResourceGroup,
    sortField,
    pageSize = TABLE_PAGE_OPTION[0],
  } = props;

  const [page, onSetPage] = useState(1);
  const [isModalOpen, setModalOpen] = useState(false);
  const [searchText, onSetSearchText] = useState("");
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedRowKeys, onSetSelectedRowKeys] = useState<number[]>([]);
  const navigate = useNavigate();

  const listSortField = useMemo(
    () => [
      {
        label: translate("resourceGroup.name"),
        value: "name",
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

  const { getListResourceGroup, loading: getDataLoading } =
    useGetListResourceGroup();
  const { isSuccess, loading, deleteResourceGroup } = useDeleteResourceGroup();
  const { tableSectionRef, scrollHeight: tableScrollHeight } =
    useTableScrollHeight({ deps: [totalData] });

  useEffect(() => {
    props?.actSaveSelectedResourceGroup(null);

    // reset data
    props?.actSaveGetListResource({
      data: [],
      page: 1,
      pageSize: 1000,
      totalData: 0,
    });
  }, []);

  useEffect(() => {
    clearTimeout(searchTimeOut);
    searchTimeOut = setTimeout(() => {
      getListResourceGroup({ page, pageSize, searchText, sortField });
    }, 200);
  }, [searchText, page, pageSize, sortField]);

  // delete group
  const onDeleteResourceGroup = () => {
    if (selectedRowKeys.length > 0) {
      deleteResourceGroup(selectedRowKeys);
    }
  };

  useEffect(() => {
    if (!loading && isSuccess) {
      onSetSelectedRowKeys([]);
      getListResourceGroup({ page, pageSize, searchText, sortField });
    }
  }, [loading, isSuccess]);

  const onTableChange = (pagination?: PaginationProps) => {
    pagination?.current !== page && onSetPage(pagination?.current!);
    pagination?.pageSize !== pageSize &&
      props.actSetPageSize(pagination?.pageSize!);
  };

  useListReset({
    page,
    pageSize,
    totalData,
    listFilter: [searchText],
    sort: sortField,
    onSetPage,
    onSetSelectedRowKeys,
  });

  const onRowSelectionChange = (selectedKeys: any) => {
    onSetSelectedRowKeys(selectedKeys);
  };

  const onEditResourceGroup = (group: IResourceGroup) => {
    props?.actSaveSelectedResourceGroup(group);
    setModalOpen(true);
    setCurrentStep(0);
  };

  const onCreateResourceGroup = () => {
    setModalOpen(true);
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

  const onViewGroup = (groupID: number) => {
    navigate(`/dashboard/resource?group=${groupID}&mode=${VIEW_MODE.RESOURCE}`);
  };

  const expandedRowRender = (record: IResourceGroup) => {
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

  const onChangeSortField = (value: string) => {
    props?.actSetSortField({ field: value } as ISorter);
  };

  const onChangeSortOrder = (value: string) => {
    props?.actSetSortField({ order: value } as ISorter);
  };

  const dataSource: any[] = listResourceGroup?.map(
    (group: IResourceGroup, index: number) => ({
      ...group,
      index: (page - 1) * pageSize + index + 1,
    }),
  );

  return (
    <PageWrapper>
      <ResourceStats />

      <div className="heading">
        <SearchInput
          onChange={onSetSearchText}
          value={searchText}
          placeholder={translate("button.search")}
          style={{ width: "30rem" }}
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
          onClick={onCreateResourceGroup}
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
              {translate("resource.confirm.deleteResourceGroup")}
            </span>
          }
          onConfirm={onDeleteResourceGroup}
          placement="left"
          disabled={selectedRowKeys?.length === 0}
        >
          <span>
            <DeleteButton
              text={translate("button.delete")}
              loading={loading}
              disabled={selectedRowKeys?.length === 0}
            />
          </span>
        </Popconfirm>
      </TabAction>

      <TableSectionWrapper ref={tableSectionRef}>
        <Table
          rowSelection={{
            selectedRowKeys,
            onChange: onRowSelectionChange,
          }}
          rowKey={(data) => data?.id!}
          dataSource={dataSource}
          columns={renderColumns(
            onEditResourceGroup,
            onViewGroup,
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
          scroll={{ x: 900, y: tableScrollHeight }}
          loading={getDataLoading}
          onChange={onTableChange}
          size="middle"
          expandable={{
            expandedRowRender,
            expandIcon: renderExpandIcon,
          }}
        />
      </TableSectionWrapper>

      <ModalResourceGroup
        isModalOpen={isModalOpen}
        setModalOpen={setModalOpen}
        setCurrentStep={setCurrentStep}
        currentStep={currentStep}
      />
    </PageWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listResourceGroup: state?.ResourceGroup?.listResourceGroup,
    totalData: state?.ResourceGroup?.totalData,
    sortField: state?.ResourceGroup?.sortField,
    pageSize: state?.ResourceGroup?.pageSize,
  }),
  {
    actSaveSelectedResourceGroup,
    actSaveGetListResource,
    actSetSortField,
    actSetPageSize,
  },
)(ResourceGroup);
