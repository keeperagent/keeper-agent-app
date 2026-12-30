import { connect } from "react-redux";
import { ISorter } from "@/electron/type";
import { useTranslation } from "@/hook/useTranslation";
import { RootState } from "@/redux/store";
import CardSkeleton from "./CardSkeleton";
import ListToolbar from "./ListToolbar";
import { ListWrapper } from "./style";

type IProps = {
  isMcp?: boolean;
  mcpSortField: Partial<ISorter>;
  skillSortField: Partial<ISorter>;
};

const ListSkeleton = (props: IProps) => {
  const { isMcp, mcpSortField, skillSortField } = props;
  const { translate } = useTranslation();

  return (
    <ListWrapper>
      <ListToolbar
        sortField={isMcp ? mcpSortField : skillSortField}
        addText={translate(isMcp ? "agent.addServer" : "agent.addSkill")}
      />

      <div className="list-item">
        <CardSkeleton isMcp={isMcp} />
      </div>
    </ListWrapper>
  );
};

export default connect((state: RootState) => ({
  mcpSortField: state?.McpServer?.sortField,
  skillSortField: state?.AgentSkill?.sortField,
}))(ListSkeleton);
