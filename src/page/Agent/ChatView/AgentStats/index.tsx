import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { getListAgentStat } from "@/page/Agent/config";
import { Wrapper } from "./style";

const AgentStats = (props: any) => {
  const { agentStats } = props;
  const { translate } = useTranslation();

  if (!agentStats) {
    return null;
  }

  // example: "8 sub-agents · 64 tools · 3 skills"
  const statsText = getListAgentStat(agentStats, translate)
    .map(({ count, label }) => `${count} ${label}`)
    .join(" · ");

  return <Wrapper>{statsText}</Wrapper>;
};

export default connect((state: RootState) => ({
  agentStats: state?.Agent?.agentStats || null,
}))(AgentStats);
