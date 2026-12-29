import { useState, useEffect, useMemo, ComponentType } from "react";
import { Table, PaginationProps, Button, Popconfirm, Select } from "antd";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import { connect } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { RootState } from "@/redux/store";
import { formatTime, getPortfolioAppImg } from "@/service/util";
import { DeleteButton, IconButton, IconButtonGroup } from "@/component/Button";
import EmptyText from "@/component/EmptyText";
import { SearchInput } from "@/component/Input";
import {
  EditIcon,
  DownArrowIcon,
  UpArrowIcon,
  EyeOpenIcon,
} from "@/component/Icon";
import { TotalData, AnimatedNumber, ListItemCell } from "@/component";
import { onShowFullText } from "@/component/ListItemCell";
import {
  useGetListWalletGroup,
  useDeleteWalletGroup,
  useTranslation,
  useGetWalletGroupDependency,
  useTableScrollHeight,
  useListReset,
  useOpenModalFromUrl,
} from "@/hook";
import {
  actSaveSelectedWalletGroup,
  actSetModalDependencyOpen,
  actSetSortField,
  actSetPageSize,
} from "@/redux/walletGroup";
import ModalDeleteDependency from "@/component/ModalDeleteDependency";
import { actSaveGetListWallet } from "@/redux/wallet";
import { ISorter, IWalletGroup } from "@/electron/type";
import { PORTFOLIO_APP_NAME, SORT_ORDER } from "@/electron/constant";
import {
  EMPTY_STRING,
  TABLE_PAGE_OPTION,
  PAGE_SIZE_CHANGER,
} from "@/config/constant";
import { VIEW_MODE as PROFILE_VIEW_MODE } from "@/page/Profile/constant";
import ModalWalletGroup from "./ModalWalletGroup";
import WalletStats from "../WalletStats";
import {
  WalletGroupWrapper,
  PortfolioAppWrapper,
  ExpandIconWrapper,
  ExpandRowWrapper,
  LinkHoverWrapper,
  TableSectionWrapper,
} from "./style";
import { VIEW_MODE } from "../constant";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;

let searchTimeOut: any = null;

const renderColumns = (
  onEditWalletGroup: (group: IWalletGroup) => void,
  onViewGroup: (groupID: number) => void,
  searchText: string,
  translate: any,
  locale: string,
) => [
  {
    title: translate("indexTable"),
    dataIndex: "index",
    width: "5%",
  },
  {
    title: translate("walletGroup.name"),
    dataIndex: "name",
    width: "38%",
    render: (value: string, record: IWalletGroup) => (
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
    title: translate("wallet.allNumberWallets"),
    dataIndex: "totalWallet",
    width: "13%",
    render: (value: number) => <AnimatedNumber value={value || 0} />,
  },
  {
    title: translate("wallet.portfolio"),
    dataIndex: "portfolioApp",
    width: "13%",
    render: (portfolioApp: string | null) => {
      return portfolioApp ? (
        <PortfolioAppWrapper>
          <div className="icon">
            <img src={getPortfolioAppImg(portfolioApp)} alt="" />
          </div>
          <span className="text">{PORTFOLIO_APP_NAME[portfolioApp]}</span>
        </PortfolioAppWrapper>
      ) : (
        <EmptyText />
      );
    },
  },
  {
    title: translate("usedByProfileGroup"),
    dataIndex: "totalUsed",
    width: "15%",
    render: (_value: unknown, record: IWalletGroup) => (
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
    render: (text: any, record: IWalletGroup) => (
      <IconButtonGroup>
        <IconButton
          title={translate("view")}
          icon={<EyeOpenIcon />}
          onClick={() => onViewGroup(record?.id!)}
        />
        <IconButton
          title={translate("button.edit")}
          icon={<EditIcon />}
          onClick={() => onEditWalletGroup(record)}
        />
      </IconButtonGroup>
    ),
  },
];

const WalletGroup = (props: any) => {
  const { translate, locale } = useTranslation();
  const {
    totalData,
    listWalletGroup,
    sortField,
    pageSize = TABLE_PAGE_OPTION[0],
  } = props;

  const [page, onSetPage] = useState(1);
  const [isModalOpen, setModalOpen] = useState(false);
  const [searchText, onSetSearchText] = useState("");
  const [selectedRowKeys, onSetSelectedRowKeys] = useState<number[]>([]);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const listSortField = useMemo(
    () => [
      {
        label: translate("walletGroup.name"),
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

  const { getListWalletGroup, loading: getDataLoading } =
    useGetListWalletGroup();
  const {
    isSuccess,
    loading,
    deleteWalletGroup,
    hasDependencyError,
    setHasDependencyError,
  } = useDeleteWalletGroup();
  const { getWalletGroupDependency, loading: getDependencyLoading } =
    useGetWalletGroupDependency();
  const { tableSectionRef, scrollHeight: tableScrollHeight } =
    useTableScrollHeight({ deps: [totalData], bottomSpacingPx: 60 });

  useEffect(() => {
    if (hasDependencyError && selectedRowKeys?.length > 0) {
      getWalletGroupDependency(selectedRowKeys);
      props?.actSetModalDependencyOpen(true);
    }
  }, [hasDependencyError, selectedRowKeys]);

  useEffect(() => {
    props?.actSaveSelectedWalletGroup(null);

    // reset data
    props?.actSaveGetListWallet({
      data: [],
      page: 1,
      pageSize: 1000,
      totalData: 0,
    });

    return () => {
      setHasDependencyError(false);
    };
  }, []);

  useEffect(() => {
    clearTimeout(searchTimeOut);
    searchTimeOut = setTimeout(() => {
      getListWalletGroup({ page, pageSize, searchText, sortField });
    }, 200);
  }, [searchText, page, pageSize, sortField]);

  const onEditWalletGroup = (group: IWalletGroup) => {
    props?.actSaveSelectedWalletGroup(group);
    setModalOpen(true);
  };

  // delete group
  const onDeleteWalletGroup = () => {
    if (selectedRowKeys.length > 0) {
      deleteWalletGroup(selectedRowKeys);
    }
  };

  useEffect(() => {
    if (!loading && isSuccess) {
      onSetSelectedRowKeys([]);
      getListWalletGroup({ page, pageSize, searchText, sortField });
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

  const onOpenModalWalletGroup = () => {
    setModalOpen(true);
  };

  useOpenModalFromUrl(
    onOpenModalWalletGroup,
    searchParams.get("mode") !== VIEW_MODE.WALLET,
  );

  const onShowTotalData = () => {
    let text = `${totalData} ${translate("data")}`;
    if (selectedRowKeys?.length > 0) {
      text += `. ${selectedRowKeys?.length} ${translate("data")} ${translate(
        "selected",
      )}`;
    }

    return <TotalData text={text} />;
  };

  const expandedRowRender = (record: IWalletGroup) => {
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

  const onViewGroup = (groupID: number) => {
    navigate(`/dashboard/wallet?group=${groupID}&mode=${VIEW_MODE.WALLET}`);
  };

  const onChangeSortField = (value: string) => {
    props?.actSetSortField({ field: value } as ISorter);
  };

  const onChangeSortOrder = (value: string) => {
    props?.actSetSortField({ order: value } as ISorter);
  };

  const dataSource: any[] = listWalletGroup?.map(
    (group: IWalletGroup, index: number) => ({
      ...group,
      index: (page - 1) * pageSize + index + 1,
    }),
  );

  return (
    <WalletGroupWrapper>
      <WalletStats />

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

        <div className="actions">
          <Button
            type="primary"
            style={{ marginRight: "var(--margin-right)" }}
            onClick={onOpenModalWalletGroup}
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
                {translate("wallet.confirm.deleteWalletGroup.toWallet")}
              </span>
            }
            onConfirm={onDeleteWalletGroup}
            placement="left"
            disabled={selectedRowKeys?.length === 0}
          >
            <span>
              <DeleteButton
                text={translate("button.delete")}
                loading={loading || getDependencyLoading}
                disabled={selectedRowKeys?.length === 0}
              />
            </span>
          </Popconfirm>
        </div>
      </div>

      <TableSectionWrapper ref={tableSectionRef}>
        <Table
          rowSelection={{
            selectedRowKeys,
            onChange: onRowSelectionChange,
          }}
          rowKey={(data) => data?.id!}
          dataSource={dataSource}
          columns={renderColumns(
            onEditWalletGroup,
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
          expandable={{
            expandedRowRender,
            expandIcon: renderExpandIcon,
          }}
          scroll={{ x: 900, y: tableScrollHeight }}
          loading={getDataLoading}
          onChange={onTableChange}
          size="middle"
        />
      </TableSectionWrapper>

      <ModalDeleteDependency />
      <ModalWalletGroup isModalOpen={isModalOpen} setModalOpen={setModalOpen} />
    </WalletGroupWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listWalletGroup: state?.WalletGroup?.listWalletGroup,
    totalData: state?.WalletGroup?.totalData,
    sortField: state?.WalletGroup?.sortField,
    pageSize: state?.WalletGroup?.pageSize,
  }),
  {
    actSaveSelectedWalletGroup,
    actSaveGetListWallet,
    actSetModalDependencyOpen,
    actSetSortField,
    actSetPageSize,
  },
)(WalletGroup);
