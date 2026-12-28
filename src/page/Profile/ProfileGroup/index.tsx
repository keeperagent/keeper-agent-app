import { useState, useEffect, useMemo, ComponentType } from "react";
import {
  Table,
  PaginationProps,
  Button,
  Segmented,
  Popconfirm,
  Select,
} from "antd";
import { connect } from "react-redux";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import { useNavigate, useLocation } from "react-router-dom";
import qs from "qs";
import { formatTime } from "@/service/util";
import { DeleteButton, IconButton, IconButtonGroup } from "@/component/Button";
import TabAction from "@/component/TabAction";
import { SearchInput } from "@/component/Input";
import {
  EditIcon,
  BubbleIcon,
  ListIcon,
  EyeOpenIcon,
  DownArrowIcon,
  UpArrowIcon,
} from "@/component/Icon";
import { TotalData, AnimatedNumber, ListItemCell } from "@/component";
import { RootState } from "@/redux/store";
import {
  useGetListProfileGroup,
  useDeleteProfileGroup,
  useTranslation,
  useTableScrollHeight,
  useListReset,
  useOpenModalFromUrl,
} from "@/hook";
import {
  actSaveSelectedProfileGroup,
  actSetSortField,
  actSetPageSize,
} from "@/redux/profileGroup";
import { actSaveGetListProfile } from "@/redux/profile";
import {
  CAMPAIGN_VIEW_MODE,
  TABLE_PAGE_OPTION,
  PAGE_SIZE_CHANGER,
} from "@/config/constant";
import { IProfileGroup, ISorter } from "@/electron/type";
import { EMPTY_STRING } from "@/config/constant";
import { SORT_ORDER } from "@/electron/constant";
import { IListItem, onShowFullText } from "@/component/ListItemCell";
import { VIEW_MODE as RESOURCE_VIEW_MODE } from "@/page/Resource/constant";
import { VIEW_MODE as WALLET_VIEW_MODE } from "@/page/Wallet/constant";
import ModalProfileGroup from "./ModalProfileGroup";
import ProfileGroupChart from "./ProfileGroupChart";
import {
  ProfileGroupWrapper,
  IconWrapper,
  LinkHoverWrapper,
  ExpandRowWrapper,
  ExpandIconWrapper,
  TableSectionWrapper,
} from "./style";
import { VIEW_MODE } from "../constant";
import ProfileStats from "../ProfileStats";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;

let searchTimeOut: any = null;
const GROUP_VIEW_MODE = {
  CHART: "CHART",
  LIST: "LIST",
};

// the wallet group first, then the resource groups
const getListContent = (
  profileGroup: IProfileGroup,
  translate: any,
): IListItem[] => {
  const { walletGroup, listResourceGroup } = profileGroup;
  const listContent: IListItem[] = (listResourceGroup || []).map(
    (resourceGroup) => ({
      key: `resource-${resourceGroup.id}`,
      name: resourceGroup.name,
      description: translate("resource.resourceGroup"),
      link: `/dashboard/resource?group=${resourceGroup.id}&mode=${RESOURCE_VIEW_MODE.RESOURCE}`,
    }),
  );
  if (walletGroup?.id) {
    listContent.unshift({
      key: `wallet-${walletGroup.id}`,
      name: walletGroup.name,
      description: translate("wallet.walletGroup"),
      link: `/dashboard/wallet?group=${walletGroup.id}&mode=${WALLET_VIEW_MODE.WALLET}`,
    });
  }
  return listContent;
};

const renderColumns = (
  onEditProfileGroup: (group: IProfileGroup) => void,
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
    title: translate("profileGroup.name"),
    dataIndex: "name",
    width: "25%",
    render: (value: string, record: IProfileGroup) => (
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
    title: translate("profileGroup.walletAndResource"),
    dataIndex: "content",
    width: "25%",
    render: (_value: unknown, record: IProfileGroup) => (
      <ListItemCell listItem={getListContent(record, translate)} />
    ),
  },
  {
    title: translate("profileGroup.totalProfile"),
    dataIndex: "totalProfile",
    width: "12%",
    render: (value: number) => <AnimatedNumber value={value || 0} />,
  },
  {
    title: translate("usedByCampaign"),
    dataIndex: "totalUsed",
    width: "20%",
    render: (_value: unknown, record: IProfileGroup) => (
      <ListItemCell
        listItem={(record?.listCampaign || []).map((campaign) => ({
          key: campaign.id!,
          name: campaign.name,
          description: formatTime(Number(campaign.createAt), locale),
          link: `/dashboard/campaign?campaignId=${campaign.id}&mode=${CAMPAIGN_VIEW_MODE.VIEW_PROFILE}`,
        }))}
      />
    ),
  },
  {
    title: "",
    render: (text: any, record: IProfileGroup) => (
      <IconButtonGroup>
        <IconButton
          title={translate("view")}
          icon={<EyeOpenIcon />}
          onClick={() => onViewGroup(record?.id!)}
        />
        <IconButton
          title={translate("button.edit")}
          icon={<EditIcon />}
          onClick={() => onEditProfileGroup(record)}
        />
      </IconButtonGroup>
    ),
  },
];

const ProfileGroup = (props: any) => {
  const { translate, locale } = useTranslation();
  const {
    totalData,
    listProfileGroup,
    sortField,
    pageSize = TABLE_PAGE_OPTION[0],
  } = props;

  const [page, onSetPage] = useState(1);
  const [isModalOpen, setModalOpen] = useState(false);
  const [searchText, onSetSearchText] = useState("");
  const [selectedRowKeys, onSetSelectedRowKeys] = useState<number[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [viewMode, setViewMode] = useState(GROUP_VIEW_MODE.LIST);
  const navigate = useNavigate();
  const location = useLocation();
  const { search } = location;
  const { groupID, groupMode, mode } = qs.parse(search, {
    ignoreQueryPrefix: true,
  });

  const listSortField = useMemo(
    () => [
      {
        label: translate("profileGroup.name"),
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

  const { getListProfileGroup, loading: getDataLoading } =
    useGetListProfileGroup();
  const { isSuccess, loading, deleteProfileGroup } = useDeleteProfileGroup();
  const { tableSectionRef, scrollHeight: tableScrollHeight } =
    useTableScrollHeight({ deps: [totalData, viewMode] });

  useEffect(() => {
    setViewMode(
      groupMode && groupMode !== "undefined"
        ? groupMode?.toString()
        : GROUP_VIEW_MODE.LIST,
    );
  }, [groupMode]);

  useEffect(() => {
    props?.actSaveSelectedProfileGroup(null);

    // reset data
    props?.actSaveGetListProfile({
      data: [],
      page: 1,
      pageSize: 1000,
      totalData: 0,
    });
  }, []);

  useEffect(() => {
    clearTimeout(searchTimeOut);
    searchTimeOut = setTimeout(() => {
      getListProfileGroup({ page, pageSize, searchText, sortField });
    }, 200);
  }, [searchText, page, pageSize, sortField]);

  const onEditProfileGroup = (group: IProfileGroup) => {
    props?.actSaveSelectedProfileGroup(group);
    setModalOpen(true);
    setCurrentStep(0);
  };

  // delete group
  const onDeleteProfileGroup = () => {
    if (selectedRowKeys.length > 0) {
      deleteProfileGroup(selectedRowKeys);
    }
  };

  useEffect(() => {
    if (!loading && isSuccess) {
      onSetSelectedRowKeys([]);
      getListProfileGroup({ page, pageSize, searchText, sortField });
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

  const onOpenModalProfileGroup = () => {
    setModalOpen(true);
  };
  useOpenModalFromUrl(onOpenModalProfileGroup, mode !== VIEW_MODE.PROFILE);

  const onShowTotalData = () => {
    let text = `${totalData} ${translate("data")}`;
    if (selectedRowKeys?.length > 0) {
      text += `. ${selectedRowKeys?.length} ${translate("data")} ${translate(
        "selected",
      )}`;
    }

    return <TotalData text={text} />;
  };

  const expandedRowRender = (record: IProfileGroup) => {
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
    navigate(
      `/dashboard/profile?group=${groupID}&mode=${VIEW_MODE.PROFILE}&groupMode=${groupMode}`,
    );
  };

  const onChangeViewMode = (value: string | number) => {
    navigate(
      `/dashboard/profile?group=${groupID}&mode=${VIEW_MODE.PROFILE_GROUP}&groupMode=${value}`,
    );
  };

  const onChangeSortField = (value: string) => {
    props?.actSetSortField({ field: value } as ISorter);
  };

  const onChangeSortOrder = (value: string) => {
    props?.actSetSortField({ order: value } as ISorter);
  };

  const dataSource: any[] = listProfileGroup?.map(
    (group: IProfileGroup, index: number) => ({
      ...group,
      index: (page - 1) * pageSize + index + 1,
    }),
  );

  return (
    <ProfileGroupWrapper>
      {/* the chart needs the full height */}
      {viewMode === GROUP_VIEW_MODE.LIST && <ProfileStats />}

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
            marginRight: "var(--margin-right)",
          }}
          value={sortField?.order || null}
          onChange={onChangeSortOrder}
          loading={getDataLoading}
        />

        <Segmented
          options={[
            {
              value: GROUP_VIEW_MODE.LIST,
              icon: (
                <IconWrapper>
                  <ListIcon />
                </IconWrapper>
              ),
            },
            {
              value: GROUP_VIEW_MODE.CHART,
              icon: (
                <IconWrapper>
                  <BubbleIcon />
                </IconWrapper>
              ),
            },
          ]}
          value={viewMode}
          style={{ marginRight: "auto" }}
          onChange={onChangeViewMode}
          size="large"
        />
      </div>

      <TabAction container={props?.actionContainer}>
        <Button
          type="primary"
          style={{ marginRight: "var(--margin-right)" }}
          onClick={onOpenModalProfileGroup}
        >
          {translate("button.createNew")}
        </Button>

        {viewMode === GROUP_VIEW_MODE.LIST && (
          <Popconfirm
            title={
              <span
                style={{
                  width: "30rem",
                  display: "block",
                }}
              >
                {translate("profile.confirm.deleteProfile")}
              </span>
            }
            onConfirm={onDeleteProfileGroup}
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
        )}
      </TabAction>

      {viewMode === GROUP_VIEW_MODE.CHART ? (
        <ProfileGroupChart />
      ) : (
        <TableSectionWrapper ref={tableSectionRef}>
          <Table
            rowSelection={{
              selectedRowKeys,
              onChange: onRowSelectionChange,
            }}
            rowKey={(data) => data?.id!}
            dataSource={dataSource}
            columns={renderColumns(
              onEditProfileGroup,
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
      )}

      <ModalProfileGroup
        isModalOpen={isModalOpen}
        setModalOpen={setModalOpen}
        setCurrentStep={setCurrentStep}
        currentStep={currentStep}
      />
    </ProfileGroupWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listProfileGroup: state?.ProfileGroup?.listProfileGroup,
    totalData: state?.ProfileGroup?.totalData,
    sortField: state?.ProfileGroup?.sortField,
    pageSize: state?.ProfileGroup?.pageSize,
  }),
  {
    actSaveSelectedProfileGroup,
    actSaveGetListProfile,
    actSetSortField,
    actSetPageSize,
  },
)(ProfileGroup);
