import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { connect } from "react-redux";
import { Button, Pagination } from "antd";
import { SearchInput } from "@/component/Input";
import { AgentIcon } from "@/component/Icon";
import EmptyBox from "@/component/EmptyBox";
import {
  useGetListAgentProfile,
  useGetOneAgentProfile,
  useDeleteAgentProfile,
} from "@/hook/agentProfile";
import { actSaveSelectedAgentProfile } from "@/redux/agentProfile";
import { RootState } from "@/redux/store";
import { IAgentProfile } from "@/electron/type";
import { useTranslation } from "@/hook/useTranslation";
import { useHasLoaded } from "@/hook/useHasLoaded";
import AgentProfileCard from "./AgentProfileCard";
import AgentProfileDetail from "./AgentProfileDetail";
import ModalAgentProfile from "./ModalAgentProfile";
import ProfileCardSkeleton from "./ProfileSkeleton/ProfileCardSkeleton";
import { Wrapper } from "./style";

const PAGE_SIZE = 12;

type Props = {
  listAgentProfile: IAgentProfile[];
  totalData: number;
  page: number;
  selectedAgentProfile: IAgentProfile | null;
  actSaveSelectedAgentProfile: (profile: IAgentProfile | null) => void;
  onOpenChat?: (profile: IAgentProfile) => void;
};

const AgentProfileManager = (props: Props) => {
  const {
    listAgentProfile,
    totalData,
    page,
    selectedAgentProfile,
    onOpenChat,
    actSaveSelectedAgentProfile,
  } = props;
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const agentProfileId: number | null =
    Number(searchParams.get("agentProfileId")) || null;
  const { translate } = useTranslation();

  const { loading, getListAgentProfile } = useGetListAgentProfile();
  const hasLoaded = useHasLoaded(loading);
  const { getOneAgentProfile, data: fetchedAgentProfile } =
    useGetOneAgentProfile();
  const { deleteAgentProfile } = useDeleteAgentProfile();
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [searchText, setSearchText] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    getListAgentProfile({
      page: 1,
      pageSize: PAGE_SIZE,
      includeWorkflowAgent: true,
    });
  }, []);

  useEffect(() => {
    if (!agentProfileId) {
      actSaveSelectedAgentProfile(null);
      return;
    }
    getOneAgentProfile(agentProfileId);
  }, [agentProfileId]);

  useEffect(() => {
    if (!fetchedAgentProfile || fetchedAgentProfile.id !== agentProfileId) {
      return;
    }
    actSaveSelectedAgentProfile(fetchedAgentProfile);
  }, [fetchedAgentProfile]);

  const onSearch = (value: string) => {
    setSearchText(value);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      getListAgentProfile({
        page: 1,
        pageSize: PAGE_SIZE,
        searchText: value || undefined,
        includeWorkflowAgent: true,
      });
    }, 300);
  };

  const onOpenCreate = () => {
    actSaveSelectedAgentProfile(null);
    setModalOpen(true);
  };

  const onOpenEdit = (profile: IAgentProfile) => {
    actSaveSelectedAgentProfile(profile);
    setModalOpen(true);
  };

  const onCloseModal = () => {
    setModalOpen(false);
    setTimeout(() => {
      actSaveSelectedAgentProfile(null);
    }, 300);
  };

  const onDelete = (profile: IAgentProfile) => {
    deleteAgentProfile(profile.id!);
  };

  const onPageChange = (newPage: number) => {
    getListAgentProfile({
      page: newPage,
      pageSize: PAGE_SIZE,
      searchText,
      includeWorkflowAgent: true,
    });
  };

  const onOpenDetail = (profile: IAgentProfile) => {
    actSaveSelectedAgentProfile(profile);
    const updatedParams = new URLSearchParams(searchParams);
    updatedParams.set("agentProfileId", String(profile.id));
    setSearchParams(updatedParams, { state: { isFromList: true } });
  };

  const onCloseDetail = () => {
    if (location.state?.isFromList) {
      navigate(-1);
      return;
    }
    const updatedParams = new URLSearchParams(searchParams);
    updatedParams.delete("agentProfileId");
    setSearchParams(updatedParams, { replace: true });
  };

  if (agentProfileId && selectedAgentProfile?.id === agentProfileId) {
    return (
      <AgentProfileDetail
        agentProfileId={agentProfileId}
        onBack={onCloseDetail}
        onOpenChat={onOpenChat}
      />
    );
  }

  const isFirstLoad = listAgentProfile.length === 0 && !hasLoaded;
  const isListEmpty = listAgentProfile.length === 0 && !isFirstLoad;
  const showAddInBox = isListEmpty && !searchText;

  return (
    <Wrapper>
      <div className="header">
        <div className="header-search">
          <SearchInput
            value={searchText}
            onChange={onSearch}
            placeholder={translate("button.search")}
            style={{ width: "100%" }}
          />
        </div>

        {!showAddInBox && (
          <Button
            className="header-add-btn"
            type="primary"
            onClick={onOpenCreate}
          >
            {translate("agent.addProfile")}
          </Button>
        )}
      </div>

      <div className="card-grid">
        {isFirstLoad && <ProfileCardSkeleton />}
        {listAgentProfile.map((profile: IAgentProfile) => (
          <AgentProfileCard
            key={profile.id}
            profile={profile}
            onEdit={onOpenEdit}
            onDelete={onDelete}
            onOpenChat={onOpenDetail}
            onChat={onOpenChat}
          />
        ))}
      </div>

      {isListEmpty && (
        <EmptyBox
          icon={<AgentIcon />}
          title={translate("agent.noProfileAgents")}
          description={translate("agent.addProfileDesc")}
          buttonText={translate("agent.addProfile")}
          onAdd={onOpenCreate}
          searchText={searchText}
        />
      )}

      {totalData > PAGE_SIZE && (
        <div className="pagination">
          <Pagination
            current={page}
            pageSize={PAGE_SIZE}
            total={totalData}
            onChange={onPageChange}
            showSizeChanger={false}
            size="small"
          />
        </div>
      )}

      <ModalAgentProfile
        open={modalOpen}
        profile={selectedAgentProfile}
        onClose={onCloseModal}
      />
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listAgentProfile: state?.AgentProfile?.listAgentProfile || [],
    totalData: state?.AgentProfile?.totalData || 0,
    page: state?.AgentProfile?.page || 1,
    selectedAgentProfile: state?.AgentProfile?.selectedAgentProfile || null,
  }),
  { actSaveSelectedAgentProfile },
)(AgentProfileManager);
