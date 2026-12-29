import { Fragment, useEffect, useState } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { getListAgentStat } from "@/page/Agent/config";
import { Wrapper } from "./style";

const StatsLine = (props: any) => {
  const { isActive, agentStats } = props;
  const { translate } = useTranslation();
  const isOpen = Boolean(isActive && agentStats);
  const [lastStats, setLastStats] = useState(isOpen ? agentStats : null);

  useEffect(() => {
    if (isOpen) {
      setLastStats(agentStats);
    }
  }, [isOpen, agentStats]);

  const shownStats = isOpen ? agentStats : lastStats;
  const listStat = shownStats ? getListAgentStat(shownStats, translate) : [];

  return (
    <Wrapper $isOpen={isOpen}>
      <div className="stats-text">
        {listStat.map(({ count, label }, index) => (
          <Fragment key={label}>
            {index > 0 && " · "}
            <span className="count">{count}</span> {label}
          </Fragment>
        ))}
      </div>
    </Wrapper>
  );
};

export default connect((state: RootState) => ({
  agentStats: state?.Agent?.agentStats || null,
}))(StatsLine);
