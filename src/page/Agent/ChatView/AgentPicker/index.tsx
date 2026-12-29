import { useEffect, useMemo, useState } from "react";
import { connect } from "react-redux";
import { Empty, Input, Popover } from "antd";
import { DownOutlined } from "@ant-design/icons";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { IAgentProfile } from "@/electron/type";
import { EMPTY_STRING } from "@/config/constant";
import { actSaveSelectedAgentProfile } from "@/redux/agent";
import AgentStats from "../AgentStats";
import OptionItem from "../ContextBar/OptionItem";
import { OptionListWrapper } from "../ContextBar/style";
import { PickerButton, SearchWrapper } from "./style";

const MAX_AGENT_WITHOUT_SEARCH = 8;

const AgentPicker = (props: any) => {
  const {
    listAgentProfile,
    selectedAgentProfile,
    onSearchProfile,
    isProfileSearchLoading,
  } = props;
  const { translate } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [hasSearch, setHasSearch] = useState(false);

  useEffect(() => {
    if (listAgentProfile.length > MAX_AGENT_WITHOUT_SEARCH) {
      setHasSearch(true);
    }
  }, [listAgentProfile]);

  const listOption: IAgentProfile[] = useMemo(() => {
    const isSelectedInList = listAgentProfile.some(
      (profile: IAgentProfile) => profile.id === selectedAgentProfile?.id,
    );
    if (isSelectedInList || searchText || !selectedAgentProfile) {
      return listAgentProfile;
    }
    return [selectedAgentProfile, ...listAgentProfile];
  }, [listAgentProfile, selectedAgentProfile, searchText]);

  const onSearch = (text: string) => {
    setSearchText(text);
    onSearchProfile(text);
  };

  const onOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open || searchText) {
      onSearch("");
    }
  };

  const onSelectProfile = (profile: IAgentProfile) => {
    onOpenChange(false);
    props.actSaveSelectedAgentProfile(profile);
  };

  const content = (
    <div>
      {hasSearch && (
        <SearchWrapper>
          <Input
            size="medium"
            value={searchText}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={translate("button.search")}
            allowClear
            autoFocus
            className="custom-input"
          />
        </SearchWrapper>
      )}

      <OptionListWrapper $width="30rem">
        {listOption.length === 0 && !isProfileSearchLoading && (
          <Empty description={translate("agent.noAgentFound")} />
        )}

        {listOption.map((profile: IAgentProfile) => (
          <OptionItem
            key={profile.id}
            name={profile.name}
            description={profile.description}
            isActive={profile.id === selectedAgentProfile?.id}
            onClick={() => onSelectProfile(profile)}
          />
        ))}
      </OptionListWrapper>

      <AgentStats />
    </div>
  );

  return (
    <Popover
      trigger="click"
      placement="topLeft"
      open={isOpen}
      onOpenChange={onOpenChange}
      content={content}
      destroyOnHidden
    >
      <PickerButton type="button">
        <span className="name">
          {selectedAgentProfile?.name || EMPTY_STRING}
        </span>
        <DownOutlined className="arrow" />
      </PickerButton>
    </Popover>
  );
};

export default connect(
  (state: RootState) => ({
    selectedAgentProfile: state?.Agent?.selectedAgentProfile || null,
    listAgentProfile: state?.AgentProfile?.listAgentProfile || [],
  }),
  { actSaveSelectedAgentProfile },
)(AgentPicker);
