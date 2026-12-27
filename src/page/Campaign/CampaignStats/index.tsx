import { useEffect, useState } from "react";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import _ from "lodash";
import dayjs from "dayjs";
import { Popover } from "antd";
import { AnimatedNumber } from "@/component";
import Duration from "@/component/StatCards/Duration";
import { Wrapper } from "@/component/StatCards/style";
import { CAMPAIGN_VIEW_MODE, DEFAULT_COLOR_PICKER } from "@/config/constant";
import { ICampaign, IRunningWorkflow } from "@/electron/type";
import { useGetCampaignStats, useTranslation } from "@/hook";
import { RootState } from "@/redux/store";
import { trimText } from "@/service/util";
import { CampaignList } from "./style";

const REFRESH_TIME_MS = 30_000;
const MAX_NAME_LENGTH = 22;
const MAX_CAMPAIGN_IN_LIST = 10;

const formatPercent = (ratio: number): string => {
  const percent = Math.round(ratio * 100);
  return percent === 0 ? "<1%" : `${percent}%`;
};

type IProps = {
  listCampaign: ICampaign[];
  listRunningWorkflow: IRunningWorkflow[];
};

const CampaignStats = (props: IProps) => {
  const { listCampaign, listRunningWorkflow } = props;
  const { translate } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data, getCampaignStats } = useGetCampaignStats();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    getCampaignStats();
  }, [listCampaign]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      getCampaignStats();
    }, REFRESH_TIME_MS);
    return () => clearInterval(timer);
  }, []);

  const listStat = data?.listCampaign || [];
  const totalCampaign = listStat.length;
  const readyCampaign = listStat.filter((campaign) => campaign.isReady).length;
  const notReadyCampaign = totalCampaign - readyCampaign;

  const listWithProfile = _.orderBy(
    listStat.filter((campaign) => campaign.totalProfile > 0),
    ["totalProfile"],
    ["desc"],
  );
  const totalProfile = _.sumBy(listWithProfile, "totalProfile");
  const biggestCampaign = listWithProfile[0];

  // 100 campaigns: show the 10 biggest and "90 others". 11 campaigns: show all, "1 other" saves no space
  const listShown =
    listWithProfile.length > MAX_CAMPAIGN_IN_LIST + 1
      ? listWithProfile.slice(0, MAX_CAMPAIGN_IN_LIST)
      : listWithProfile;
  const otherCount = listWithProfile.length - listShown.length;
  const otherProfile = totalProfile - _.sumBy(listShown, "totalProfile");

  const listRunning = listRunningWorkflow.filter(
    (running) => running.campaignId && !running.isWaiting,
  );
  const listRunningId = _.uniq(
    listRunning.map((running) => running.campaignId),
  );
  const runningProfile = _.sumBy(
    listStat.filter((campaign) => listRunningId.includes(campaign.id)),
    "totalProfile",
  );
  const longestRun = _.minBy(listRunning, "startedAt");

  const activeCampaign = data?.activeCampaign || 0;
  const listDay = data?.listDay || [];
  const maxDayTotal = Math.max(1, ...listDay.map((day) => day.total));
  const activePercent = totalCampaign
    ? Math.round((activeCampaign / totalCampaign) * 100)
    : 0;

  const onOpenRunning = () => {
    navigate(
      `${pathname}?campaignId=${longestRun?.campaignId}&workflowId=${longestRun?.workflowId}&mode=${CAMPAIGN_VIEW_MODE.VIEW_WORKFLOW}`,
    );
  };

  const renderCampaignList = () => (
    <CampaignList>
      {listShown.map((campaign) => (
        <div key={campaign.id} className="row">
          <span
            className="dot"
            style={{ backgroundColor: campaign.color || DEFAULT_COLOR_PICKER }}
          />
          <span className="name" title={campaign.name}>
            {campaign.name}
          </span>
          <span>{campaign.totalProfile.toLocaleString()}</span>
          <span className="percent">
            {formatPercent(campaign.totalProfile / totalProfile)}
          </span>
        </div>
      ))}

      {otherCount > 0 && (
        <div className="row">
          <span className="dot other" />
          <span className="name">
            {otherCount} {translate("campaign.stats.others")}
          </span>
          <span>{otherProfile.toLocaleString()}</span>
          <span className="percent">
            {formatPercent(otherProfile / totalProfile)}
          </span>
        </div>
      )}
    </CampaignList>
  );

  return (
    <Wrapper>
      <div className="card">
        <div className="label">{translate("campaign.stats.campaigns")}</div>
        <div className="value">
          <AnimatedNumber value={totalCampaign} />
          {totalCampaign > 0 && (
            <div className="ratio">
              {readyCampaign > 0 && (
                <span className="used" style={{ flexGrow: readyCampaign }} />
              )}
              {notReadyCampaign > 0 && (
                <span className="idle" style={{ flexGrow: notReadyCampaign }} />
              )}
            </div>
          )}
        </div>

        {totalCampaign > 0 && (
          <div className="detail">
            {readyCampaign} {translate("campaign.stats.ready")}
            {notReadyCampaign > 0 &&
              ` · ${notReadyCampaign} ${translate("campaign.stats.noWorkflow")}`}
          </div>
        )}
      </div>

      <div className="card">
        <div className="label">{translate("campaign.stats.profiles")}</div>
        <div className="value">
          <AnimatedNumber value={totalProfile} />
          {totalProfile > 0 && (
            <div className="ratio">
              {listShown.map((campaign) => (
                <span
                  key={campaign.id}
                  style={{
                    flexGrow: campaign.totalProfile,
                    backgroundColor: campaign.color || DEFAULT_COLOR_PICKER,
                  }}
                />
              ))}
              {otherCount > 0 && (
                <span className="idle" style={{ flexGrow: otherProfile }} />
              )}
            </div>
          )}
        </div>

        {biggestCampaign && (
          <Popover content={renderCampaignList()} placement="bottomLeft">
            <div className="detail chains" tabIndex={0}>
              <span className="chain">
                <span
                  className="dot"
                  style={{
                    backgroundColor:
                      biggestCampaign.color || DEFAULT_COLOR_PICKER,
                  }}
                />
                {biggestCampaign.totalProfile.toLocaleString()}{" "}
                {trimText(biggestCampaign.name, MAX_NAME_LENGTH)}
              </span>
              {listWithProfile.length > 1 && (
                <span>+{listWithProfile.length - 1} ▾</span>
              )}
            </div>
          </Popover>
        )}
      </div>

      <div className="card">
        <div className="label">
          <span>{translate("campaign.stats.running")}</span>
          {runningProfile > 0 && (
            <span>
              {runningProfile.toLocaleString()}{" "}
              {translate("campaign.stats.profilesInUse")}
            </span>
          )}
        </div>
        <div className="value">
          <AnimatedNumber value={listRunningId.length} />
        </div>

        {longestRun && (
          <button
            type="button"
            className="detail link"
            title={longestRun.campaignName}
            onClick={onOpenRunning}
          >
            {longestRun.campaignName} ·{" "}
            <Duration duration={now - longestRun.startedAt} />
          </button>
        )}
      </div>

      <div className="card">
        <div className="label">{translate("campaign.stats.active")}</div>
        <div className="value">
          <AnimatedNumber value={activeCampaign} />
          {activeCampaign > 0 && (
            <div className="bars week">
              {listDay.map((day) => (
                <div
                  key={day.date}
                  className="bar"
                  title={`${dayjs(day.date).format("DD/MM")}: ${day.total} ${translate("campaign.stats.campaignUnit")}`}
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

        {activeCampaign > 0 && (
          <div className="detail">
            {translate("campaign.stats.of")} {totalCampaign}{" "}
            {translate("campaign.stats.campaignUnit")} · {activePercent}%
          </div>
        )}
      </div>
    </Wrapper>
  );
};

export default connect((state: RootState) => ({
  listCampaign: state?.Campaign?.listCampaign,
  listRunningWorkflow: state?.WorkflowRunner?.listRunningWorkflow || [],
}))(CampaignStats);
