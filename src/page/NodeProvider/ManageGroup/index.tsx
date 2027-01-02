import _ from "lodash";
import { useState, useEffect, ComponentType } from "react";
import { Table, PaginationProps, Button, Popconfirm } from "antd";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import { connect } from "react-redux";
import { useNavigate } from "react-router-dom";
import { RootState } from "@/redux/store";
import {
  formatTime,
  getChainImg,
  IChainConfig,
  trimText,
} from "@/service/util";
import { DeleteButton, IconButton, IconButtonGroup } from "@/component/Button";
import { SearchInput } from "@/component/Input";
import { EditIcon, EyeOpenIcon } from "@/component/Icon";
import { TotalData, AnimatedNumber } from "@/component";
import ListItemCell from "@/component/ListItemCell";
import {
  useGetListNodeEndpointGroup,
  useDeleteNodeEndpointGroup,
  useTranslation,
  useListReset,
} from "@/hook";
import { actSaveSelectedNodeEndpointGroup } from "@/redux/nodeEndpointGroup";
import { actSetPageSize } from "@/redux/nodeEndpointGroup";
import { INodeEndpointGroup, INodeEndpointGroupUser } from "@/electron/type";
import { CHAIN_TYPE } from "@/electron/constant";
import {
  EMPTY_STRING,
  TABLE_PAGE_OPTION,
  PAGE_SIZE_CHANGER,
} from "@/config/constant";
import { getChainConfig } from "@/service/util";
import ModalNodeEndpointGroup from "./ModalNodeEndpointGroup";
import { PageWrapper, LinkHoverWrapper, ChainWrapper } from "./style";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;

let searchTimeOut: any = null;

const renderColumns = (
  onEditNodeEndpointGroup: (group: INodeEndpointGroup) => void,
  onViewGroup: (groupID: number) => void,
  searchText: string,
  translate: any,
  locale: string,
) => {
  const getUsedByItem = (user: INodeEndpointGroupUser) => {
    const isAgent = user.type === "AGENT";
    return {
      key: `${user.type}-${user.id}`,
      name: user.name,
      description: isAgent
        ? translate("sidebar.askAgent")
        : translate("sidebar.workflow"),
      link: isAgent
        ? `/dashboard/ask-agent?tab=AGENTS&agentProfileId=${user.id}`
        : `/dashboard/workflow?workflowId=${user.id}`,
    };
  };

  return [
    {
      title: translate("indexTable"),
      dataIndex: "index",
      width: "6%",
    },
    {
      title: translate("groupName"),
      dataIndex: "name",
      width: "20%",
      render: (value: string, record: INodeEndpointGroup) => (
        <LinkHoverWrapper onClick={() => onViewGroup(record?.id!)}>
          <div className="name">
            <Highlighter
              textToHighlight={record?.name || EMPTY_STRING}
              searchWords={[searchText]}
              highlightClassName="highlight"
            />
          </div>

          <div className="note">
            <Highlighter
              textToHighlight={trimText(record?.note || "", 55)}
              searchWords={[searchText]}
              highlightClassName="highlight"
            />
          </div>
        </LinkHoverWrapper>
      ),
    },
    {
      title: translate("wallet.blockchainType"),
      dataIndex: "chainType",
      width: "14%",
      render: (chainType: string, record: INodeEndpointGroup) => {
        chainType = chainType || CHAIN_TYPE.EVM;

        return (
          <ChainWrapper>
            <div className="icon">
              <img src={getChainImg(chainType)} alt="" />
            </div>

            <div className="chain-info">
              <span className="text">
                {(
                  _.find(getChainConfig(locale), {
                    key: chainType,
                  }) as IChainConfig
                )?.name || EMPTY_STRING}
              </span>

              {record?.chainId && record.chainId > 0 ? (
                <span className="chain-id">Chain ID: {record.chainId}</span>
              ) : null}
            </div>
          </ChainWrapper>
        );
      },
    },
    {
      title: translate("nodeProvider.endpoints"),
      dataIndex: "totalNodeEndpoint",
      width: "9%",
      render: (value: number) => <AnimatedNumber value={value || 0} />,
    },
    {
      title: translate("nodeProvider.requestsPerSecond"),
      dataIndex: "requestsPerSecond",
      width: "14%",
      render: (value: number | null) =>
        value || translate("nodeProvider.noLimit"),
    },
    {
      title: translate("usedBy"),
      dataIndex: "listUsedBy",
      width: "14%",
      render: (_value: unknown, record: INodeEndpointGroup) => (
        <ListItemCell
          listItem={(record?.listUsedBy || []).map(getUsedByItem)}
        />
      ),
    },
    {
      title: translate("updatedAt"),
      dataIndex: "updateAt",
      width: "15%",
      render: (value: number) => formatTime(Number(value)),
    },
    {
      title: "",
      width: "8%",
      render: (text: any, record: INodeEndpointGroup) => (
        <IconButtonGroup>
          <IconButton
            title={translate("view")}
            icon={<EyeOpenIcon />}
            onClick={() => onViewGroup(record?.id!)}
          />
          <IconButton
            title={translate("button.edit")}
            icon={<EditIcon />}
            onClick={() => onEditNodeEndpointGroup(record)}
          />
        </IconButtonGroup>
      ),
    },
  ];
};

const NodeProviderGroup = (props: any) => {
  const { translate, locale } = useTranslation();
  const {
    totalData,
    listNodeEndpointGroup,
    pageSize = TABLE_PAGE_OPTION[0],
  } = props;

  const [page, onSetPage] = useState(1);
  const [isModalOpen, setModalOpen] = useState(false);
  const [searchText, onSetSearchText] = useState("");
  const [selectedRowKeys, onSetSelectedRowKeys] = useState([]);
  const navigate = useNavigate();

  const { getListNodeEndpointGroup, loading: getDataLoading } =
    useGetListNodeEndpointGroup();
  const {
    isSuccess,
    loading: isDeleteLoading,
    deleteNodeEndpointGroup,
  } = useDeleteNodeEndpointGroup();

  useEffect(() => {
    props?.actSaveSelectedNodeEndpointGroup(null);
  }, []);

  useEffect(() => {
    clearTimeout(searchTimeOut);
    searchTimeOut = setTimeout(() => {
      getListNodeEndpointGroup({ page, pageSize, searchText });
    }, 200);
  }, [searchText, page, pageSize]);

  const onEditNodeEndpointGroup = (group: INodeEndpointGroup) => {
    props?.actSaveSelectedNodeEndpointGroup(group);
    setModalOpen(true);
  };

  // delete group
  const onDeleteNodeEndpointGroup = () => {
    deleteNodeEndpointGroup(selectedRowKeys);
  };

  useEffect(() => {
    if (!isDeleteLoading && isSuccess) {
      onSetSelectedRowKeys([]);
      getListNodeEndpointGroup({ page, pageSize, searchText });
    }
  }, [isDeleteLoading, isSuccess]);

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
    onSetPage,
    onSetSelectedRowKeys,
  });

  const onRowSelectionChange = (selectedKeys: any) => {
    onSetSelectedRowKeys(selectedKeys);
  };

  const onOpenModalNodeEndpointGroup = () => {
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

  const rowSelection = {
    selectedRowKeys,
    onChange: onRowSelectionChange,
  };

  const onViewGroup = (groupID: number) => {
    navigate(`/dashboard/connections?tab=node-provider&group=${groupID}`);
  };

  const dataSource: any[] = listNodeEndpointGroup?.map(
    (group: INodeEndpointGroup, index: number) => ({
      ...group,
      index: (page - 1) * pageSize + index + 1,
    }),
  );

  return (
    <PageWrapper>
      <div className="heading">
        <SearchInput
          onChange={onSetSearchText}
          value={searchText}
          placeholder={translate("button.search")}
          style={{ marginRight: "auto", width: "35rem" }}
        />

        <Button
          type="primary"
          style={{ marginRight: "var(--margin-right)" }}
          onClick={onOpenModalNodeEndpointGroup}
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
          onConfirm={onDeleteNodeEndpointGroup}
          placement="left"
          disabled={selectedRowKeys?.length === 0}
        >
          <span>
            <DeleteButton
              text={translate("button.delete")}
              loading={isDeleteLoading}
              disabled={selectedRowKeys?.length === 0}
            />
          </span>
        </Popconfirm>
      </div>

      <Table
        rowSelection={rowSelection}
        rowKey={(data) => data?.id!}
        dataSource={dataSource}
        columns={renderColumns(
          onEditNodeEndpointGroup,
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
        scroll={{ x: 1200, y: "70vh" }}
        loading={getDataLoading}
        onChange={onTableChange}
        size="middle"
      />

      <ModalNodeEndpointGroup
        isModalOpen={isModalOpen}
        setModalOpen={setModalOpen}
      />
    </PageWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listNodeEndpointGroup: state?.NodeEndpointGroup?.listNodeEndpointGroup,
    totalData: state?.NodeEndpointGroup?.totalData,
    pageSize: state?.NodeEndpointGroup?.pageSize,
  }),
  { actSaveSelectedNodeEndpointGroup, actSetPageSize },
)(NodeProviderGroup);
