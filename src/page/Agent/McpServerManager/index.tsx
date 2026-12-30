import { useEffect, useRef, useState } from "react";
import { connect } from "react-redux";
import { Pagination } from "antd";
import { PuzzleIcon } from "@/component/Icon";
import EmptyBox from "@/component/EmptyBox";
import {
  useGetListMcpServer,
  useDeleteMcpServer,
  useUpdateMcpServer,
} from "@/hook/mcpServer";
import {
  actSetSortFieldMcpServer,
  actSetModalOpenMcpServer,
  actSaveSelectedMcpServer,
} from "@/redux/mcpServer";
import { RootState } from "@/redux/store";
import { IMcpServer, ISorter } from "@/electron/type";
import { useTranslation } from "@/hook/useTranslation";
import { useHasLoaded } from "@/hook/useHasLoaded";
import ModalMcpServer from "./ModalMcpServer";
import ModalMcpServerTools from "./ModalMcpServerTools";
import McpServerItem from "./McpServerItem";
import CardSkeleton from "../ListSkeleton/CardSkeleton";
import ListToolbar from "../ListSkeleton/ListToolbar";
import { Wrapper } from "./style";

const PAGE_SIZE = 9;

const McpServerManager = (props: any) => {
  const { listMcpServer, sortField, page, totalData } = props;
  const { loading, getListMcpServer } = useGetListMcpServer();
  const { deleteMcpServer } = useDeleteMcpServer();
  const { updateMcpServer } = useUpdateMcpServer();
  const hasLoaded = useHasLoaded(loading);
  const { translate } = useTranslation();
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [searchText, setSearchText] = useState("");
  const [toolsModal, setToolsModal] = useState<{
    serverId: number;
    serverName: string;
    config: string;
    disabledTools: string[];
    item: IMcpServer;
  } | null>(null);

  const sortSorter =
    sortField && "field" in sortField ? (sortField as ISorter) : undefined;

  const fetchList = (currentPage: number = 1) => {
    getListMcpServer({
      page: currentPage,
      pageSize: PAGE_SIZE,
      searchText: searchText || undefined,
      sortField: sortSorter,
    });
  };

  useEffect(() => {
    fetchList(1);
  }, [sortField]);

  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      searchTimeoutRef.current = null;
      getListMcpServer({
        page: 1,
        pageSize: PAGE_SIZE,
        searchText: searchText || undefined,
        sortField: sortSorter,
      });
    }, 200);
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [searchText]);

  const onPageChange = (newPage: number) => {
    fetchList(newPage);
  };

  const onChangeSortField = (value: string) => {
    props?.actSetSortFieldMcpServer({ field: value } as ISorter);
  };
  const onChangeSortOrder = (value: string) => {
    props?.actSetSortFieldMcpServer({ order: value } as ISorter);
  };

  const handleAdd = () => {
    props?.actSaveSelectedMcpServer(null);
    props?.actSetModalOpenMcpServer(true);
  };

  const handleEdit = (item: IMcpServer) => {
    props?.actSaveSelectedMcpServer(item);
    props?.actSetModalOpenMcpServer(true);
  };

  const handleDelete = (id: number) => {
    deleteMcpServer(id);
  };

  const handleToggle = (item: IMcpServer) => {
    updateMcpServer({ ...item, isEnabled: !item.isEnabled });
  };

  const handleViewTools = (item: IMcpServer) => {
    if (item.id == null) {
      return;
    }

    setToolsModal({
      serverId: item.id,
      serverName: item.name || "",
      config: item.config || "",
      disabledTools: item.disabledTools || [],
      item,
    });
  };

  const handleToggleTool = (toolName: string, disabled: boolean) => {
    if (!toolsModal) return;
    const updatedDisabled = disabled
      ? [...toolsModal.disabledTools, toolName]
      : toolsModal.disabledTools.filter((t) => t !== toolName);
    setToolsModal({ ...toolsModal, disabledTools: updatedDisabled });
    updateMcpServer({ ...toolsModal.item, disabledTools: updatedDisabled });
  };

  const isFirstLoad = !listMcpServer?.length && !hasLoaded;
  const isListEmpty = !listMcpServer?.length && !isFirstLoad;
  const showAddInBox = isListEmpty && !searchText;

  return (
    <Wrapper>
      <ListToolbar
        searchText={searchText}
        sortField={sortField}
        addText={translate("agent.addServer")}
        isAddHidden={showAddInBox}
        onSearch={setSearchText}
        onChangeSortField={onChangeSortField}
        onChangeSortOrder={onChangeSortOrder}
        onAdd={handleAdd}
      />

      {isListEmpty && (
        <EmptyBox
          icon={<PuzzleIcon />}
          title={translate("agent.noMcpServer")}
          description={translate("agent.addMcpServerDesc")}
          buttonText={translate("agent.addServer")}
          onAdd={handleAdd}
          searchText={searchText}
        />
      )}

      <div className="list-item">
        {isFirstLoad && <CardSkeleton isMcp />}
        {listMcpServer?.map((item: IMcpServer) => (
          <McpServerItem
            key={item.id}
            item={item}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onToggle={handleToggle}
            onViewTools={handleViewTools}
          />
        ))}
      </div>

      {totalData > PAGE_SIZE && (
        <div className="pagination-wrap">
          <Pagination
            current={page}
            pageSize={PAGE_SIZE}
            total={totalData}
            showSizeChanger={false}
            onChange={onPageChange}
          />
        </div>
      )}

      <ModalMcpServer />
      <ModalMcpServerTools
        open={toolsModal != null}
        serverId={toolsModal?.serverId || 0}
        serverName={toolsModal?.serverName || ""}
        config={toolsModal?.config || ""}
        disabledTools={toolsModal?.disabledTools || []}
        onToggleTool={handleToggleTool}
        onClose={() => setToolsModal(null)}
      />
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listMcpServer: state?.McpServer?.listMcpServer,
    sortField: state?.McpServer?.sortField,
    page: state?.McpServer?.page || 1,
    totalData: state?.McpServer?.totalData || 0,
  }),
  {
    actSetSortFieldMcpServer,
    actSetModalOpenMcpServer,
    actSaveSelectedMcpServer,
  },
)(McpServerManager);
