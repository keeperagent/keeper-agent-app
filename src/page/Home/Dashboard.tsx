import { useCallback, useEffect, useRef } from "react";
import { Row, Col } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import {
  useGetDashboardStats,
  useOnExecutionUpdated,
  useTranslation,
  useGetFolderStatistic,
  useGetFolderPath,
} from "@/hook";
import { useAgentTaskRealtime } from "@/hook/agentTask";
import AgentAnalytic from "@/component/AgentAnalytic";
import RelationshipGraph from "@/component/RelationshipGraph";
import { actSetPageName } from "@/redux/layout";
import { COLORS, FOLDER_TYPE } from "@/config/constant";
import { IFolderPath, IFolderState } from "@/redux/folder";
import { MESSAGE } from "@/electron/constant";
import { Wrapper } from "./style";
import DashboardStats from "./DashboardStats";
import RecentFailure from "./RecentFailure";
import ListFolder from "./ListFolder";
import FolderSizeStatistic from "./FolderSizeStatistic";
import DatabaseInfo from "./DatabaseInfo";

const REFRESH_TIME_MS = 30_000;
const FOLDER_LOAD_DISTANCE = "300px"; // starts a bit before the user sees it

type IProps = {
  actSetPageName: (payload: string) => void;
  folderState: IFolderState;
  folderPath: IFolderPath;
};

const Dashboard = (props: IProps) => {
  const { folderState, folderPath } = props;
  const { translate } = useTranslation();

  const { data: dashboardStats, getDashboardStats } = useGetDashboardStats();
  const { getFolderPath } = useGetFolderPath();
  const {
    getFolderStatistic: getProfileFolderStatistic,
    loading: profilerFolderLoading,
  } = useGetFolderStatistic("profile");
  const {
    getFolderStatistic: getExtensionFolderStatistic,
    loading: extensionFolderLoading,
  } = useGetFolderStatistic("extension");
  const {
    getFolderStatistic: getSkillFolderStatistic,
    loading: skillFolderLoading,
  } = useGetFolderStatistic("skill");
  const {
    getFolderStatistic: getBrowserFolderStatistic,
    loading: browserFolderLoading,
  } = useGetFolderStatistic("browser");

  const folderSectionRef = useRef<HTMLDivElement | null>(null);

  const refreshStats = useCallback(() => {
    getDashboardStats();
  }, []);
  useOnExecutionUpdated(refreshStats);
  useAgentTaskRealtime(refreshStats);

  useEffect(() => {
    refreshStats();
    const timer = setInterval(refreshStats, REFRESH_TIME_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    getFolderPath();
  }, []);

  // reads every file on disk, so it waits until the user scrolls there
  useEffect(() => {
    if (!folderSectionRef.current) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          return;
        }
        observer.disconnect();
        getProfileFolderStatistic(20);
        getExtensionFolderStatistic(10);
        getSkillFolderStatistic(10);
        getBrowserFolderStatistic(2);
      },
      { rootMargin: FOLDER_LOAD_DISTANCE },
    );
    observer.observe(folderSectionRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    props?.actSetPageName(translate("sidebar.dashboard"));
  }, [translate]);

  const onOpenFolder = (folderPath: string) => {
    window?.electron?.send(MESSAGE.OPEN_FOLDER, {
      folderPath,
    });
  };

  return (
    <Wrapper>
      <title>{translate("sidebar.dashboard")}</title>

      <DashboardStats data={dashboardStats} />
      <RecentFailure listFailure={dashboardStats?.listFailure} />

      <div className="relationship-graph">
        <RelationshipGraph />
      </div>

      <div className="chart">
        <AgentAnalytic defaultPeriod={90} />
      </div>

      <div className="file-statistic" ref={folderSectionRef}>
        <Row
          gutter={12}
          align="top"
          style={{
            overflow: "hidden",
            marginBottom: "var(--margin-bottom-large)",
          }}
        >
          <Col span={12}>
            <DatabaseInfo />
          </Col>

          <Col span={12}>
            <FolderSizeStatistic />
          </Col>
        </Row>

        <ListFolder
          title="Profile folder"
          listData={folderState?.profileFolder}
          totalSize={folderState?.totalProfileSize}
          itemPerRow={4}
          loading={profilerFolderLoading}
          totalData={folderState?.totalProfileFolder}
          color={COLORS[7]}
          type={FOLDER_TYPE.PROFILE}
          onClickMore={() => onOpenFolder(folderPath?.profileFolderPath)}
        />

        <Row gutter={12} style={{ marginBottom: "var(--margin-bottom-large)" }}>
          <Col span={12}>
            <ListFolder
              title="Extension folder"
              listData={folderState?.extensionFolder}
              totalSize={folderState?.totalExtensionSize}
              itemPerRow={2}
              loading={extensionFolderLoading}
              totalData={folderState?.totalExtensionFolder}
              color={COLORS[6]}
              type={FOLDER_TYPE.EXTENSION}
              onClickMore={() => onOpenFolder(folderPath?.extensionFolderPath)}
            />
          </Col>

          <Col span={12}>
            <ListFolder
              title="Browser folder"
              listData={folderState?.browserFolder}
              totalSize={folderState?.totalBrowserSize}
              itemPerRow={2}
              loading={browserFolderLoading}
              totalData={folderState?.totalBrowserFolder}
              color={COLORS[8]}
              type={FOLDER_TYPE.BROWSER}
              isBrowser={true}
              onClickMore={() => onOpenFolder(folderPath?.browserFolderPath)}
            />
          </Col>
        </Row>

        <Row gutter={12}>
          <Col span={12}>
            <ListFolder
              title={translate("home.skillFolder")}
              listData={folderState?.skillFolder}
              totalSize={folderState?.totalSkillSize}
              itemPerRow={2}
              loading={skillFolderLoading}
              totalData={folderState?.totalSkillFolder}
              color={COLORS[4]}
              type={FOLDER_TYPE.SKILL}
              onClickMore={() => onOpenFolder(folderPath?.skillFolderPath)}
            />
          </Col>

          <Col span={12}></Col>
        </Row>
      </div>
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    folderState: state?.Folder,
    folderPath: state?.Folder?.folderPath,
  }),
  { actSetPageName },
)(Dashboard);
