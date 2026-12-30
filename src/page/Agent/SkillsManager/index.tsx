import { useEffect, useRef, useState } from "react";
import { connect } from "react-redux";
import { Pagination } from "antd";
import { BookIcon } from "@/component/Icon";
import EmptyBox from "@/component/EmptyBox";
import {
  useGetListAgentSkill,
  useDeleteAgentSkill,
  useUpdateAgentSkill,
} from "@/hook/agentSkill";
import {
  actSetSortFieldAgentSkill,
  actSetModalOpenAgentSkill,
  actSaveSelectedAgentSkill,
} from "@/redux/agentSkill";
import { RootState } from "@/redux/store";
import { IAgentSkill } from "@/electron/type";
import { useTranslation } from "@/hook/useTranslation";
import { useHasLoaded } from "@/hook/useHasLoaded";
import ModalAgentSkill from "./ModalAgentSkill";
import AgentSkillItem from "./AgentSkillItem";
import CardSkeleton from "../ListSkeleton/CardSkeleton";
import ListToolbar from "../ListSkeleton/ListToolbar";
import { Wrapper } from "./style";

const PAGE_SIZE = 9;

const SkillsManager = (props: any) => {
  const { listAgentSkill, sortField, page, totalData } = props;
  const { loading, getListAgentSkill } = useGetListAgentSkill();
  const { deleteAgentSkill } = useDeleteAgentSkill();
  const { updateAgentSkill } = useUpdateAgentSkill();
  const hasLoaded = useHasLoaded(loading);
  const { translate } = useTranslation();
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [searchText, setSearchText] = useState("");

  const fetchList = (currentPage: number = 1) => {
    getListAgentSkill({
      page: currentPage,
      pageSize: PAGE_SIZE,
      searchText: searchText || undefined,
      sortField: sortField,
    });
  };

  useEffect(() => {
    fetchList(1);
  }, [sortField]);

  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      searchTimeoutRef.current = null;
      getListAgentSkill({
        page: 1,
        pageSize: PAGE_SIZE,
        searchText,
        sortField,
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
    props?.actSetSortFieldAgentSkill({ field: value });
  };
  const onChangeSortOrder = (value: string) => {
    props?.actSetSortFieldAgentSkill({ order: value });
  };

  const handleAdd = () => {
    props?.actSaveSelectedAgentSkill(null);
    props?.actSetModalOpenAgentSkill(true);
  };

  const handleEdit = (item: IAgentSkill) => {
    props?.actSaveSelectedAgentSkill(item);
    props?.actSetModalOpenAgentSkill(true);
  };

  const handleDelete = (id: number) => {
    deleteAgentSkill(id);
  };

  const handleToggle = (item: IAgentSkill) => {
    updateAgentSkill({ ...item, isEnabled: !item.isEnabled });
  };

  const isFirstLoad = !listAgentSkill?.length && !hasLoaded;
  const isListEmpty = !listAgentSkill?.length && !isFirstLoad;
  const showAddInBox = isListEmpty && !searchText;

  return (
    <Wrapper>
      <ListToolbar
        searchText={searchText}
        sortField={sortField}
        addText={translate("agent.addSkill")}
        isAddHidden={showAddInBox}
        onSearch={setSearchText}
        onChangeSortField={onChangeSortField}
        onChangeSortOrder={onChangeSortOrder}
        onAdd={handleAdd}
      />

      {isListEmpty && (
        <EmptyBox
          icon={<BookIcon />}
          title={translate("agent.noSkill")}
          description={translate("agent.addSkillDescription")}
          buttonText={translate("agent.addSkill")}
          onAdd={handleAdd}
          searchText={searchText}
        />
      )}

      <div className="list-item">
        {isFirstLoad && <CardSkeleton />}
        {listAgentSkill?.map((item: IAgentSkill) => (
          <AgentSkillItem
            key={item.id}
            item={item}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onToggle={handleToggle}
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

      <ModalAgentSkill />
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listAgentSkill: state?.AgentSkill?.listAgentSkill,
    sortField: state?.AgentSkill?.sortField,
    page: state?.AgentSkill?.page,
    totalData: state?.AgentSkill?.totalData,
  }),
  {
    actSetSortFieldAgentSkill,
    actSetModalOpenAgentSkill,
    actSaveSelectedAgentSkill,
  },
)(SkillsManager);
