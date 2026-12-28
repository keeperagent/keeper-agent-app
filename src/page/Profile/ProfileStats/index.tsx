import { useEffect } from "react";
import { connect } from "react-redux";
import _ from "lodash";
import dayjs from "dayjs";
import { AnimatedNumber } from "@/component";
import GroupCard from "@/component/StatCards/GroupCard";
import RatioCard from "@/component/StatCards/RatioCard";
import { TabStatsWrapper } from "@/component/StatCards/style";
import { IProfileGroup } from "@/electron/type";
import { useGetProfileStats, useTranslation } from "@/hook";
import { RootState } from "@/redux/store";

const REFRESH_TIME_MS = 30_000;

type IProps = {
  listProfileGroup: IProfileGroup[];
};

const ProfileStats = (props: IProps) => {
  const { listProfileGroup } = props;
  const { translate } = useTranslation();
  const { data, getProfileStats } = useGetProfileStats();

  useEffect(() => {
    getProfileStats();
  }, [listProfileGroup]);

  useEffect(() => {
    const timer = setInterval(() => {
      getProfileStats();
    }, REFRESH_TIME_MS);
    return () => clearInterval(timer);
  }, []);

  const listGroup = data?.listGroup || [];
  const totalProfile = _.sumBy(listGroup, "total");
  const biggestGroup = _.maxBy(listGroup, "total");
  const inCampaign = data?.inCampaign || 0;
  const withWallet = data?.withWallet || 0;
  const withResource = data?.withResource || 0;
  const activeProfile = data?.activeProfile || 0;
  const listDay = data?.listDay || [];
  const maxDayTotal = Math.max(1, ...listDay.map((day) => day.total));
  const ofTotal = `${translate("groupStats.of")} ${totalProfile.toLocaleString()}`;

  return (
    <TabStatsWrapper>
      <GroupCard
        label={translate("profile.stats.profiles")}
        listGroup={listGroup}
        detail={`${listGroup.length} ${translate("groupStats.groups")} · ${translate("profile.stats.biggest")}: ${biggestGroup?.name}`}
      />

      <RatioCard
        label={translate("profile.stats.inCampaigns")}
        value={inCampaign}
        total={totalProfile}
        detail={`${ofTotal} · ${(totalProfile - inCampaign).toLocaleString()} ${translate("profile.stats.notInCampaign")}`}
      />

      <div className="card">
        <div className="label">{translate("profile.stats.active")}</div>
        <div className="value">
          <AnimatedNumber value={activeProfile} />
          {activeProfile > 0 && (
            <div className="bars week">
              {listDay.map((day) => (
                <div
                  key={day.date}
                  className="bar"
                  title={`${dayjs(day.date).format("DD/MM")}: ${day.total.toLocaleString()}`}
                >
                  <span
                    className={day.total > 0 ? "total" : "empty-bar"}
                    style={
                      day.total > 0
                        ? { height: `${(day.total / maxDayTotal) * 100}%` }
                        : undefined
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {totalProfile > 0 && (
          <div className="detail">
            {ofTotal} · {(totalProfile - activeProfile).toLocaleString()}{" "}
            {translate("profile.stats.idle")}
          </div>
        )}
      </div>

      <RatioCard
        label={translate("profile.stats.withWallet")}
        value={withWallet}
        total={totalProfile}
        detail={`${ofTotal} · ${withResource.toLocaleString()} ${translate("profile.stats.withResources")}`}
      />
    </TabStatsWrapper>
  );
};

export default connect((state: RootState) => ({
  listProfileGroup: state?.ProfileGroup?.listProfileGroup,
}))(ProfileStats);
