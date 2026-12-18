import { useEffect } from "react";
import { Tabs } from "antd";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import qs from "qs";
import { RootState } from "@/redux/store";
import { actSetPageName } from "@/redux/layout";
import { useTranslation } from "@/hook";
import { PipelinePageWrapper } from "./style";
import ManagePipeline from "./ManagePipeline";
import History from "./History";

export const VIEW_MODE = {
  MANAGE_PIPELINE: "MANAGE_PIPELINE",
  HISTORY: "HISTORY",
};

const PipelinePage = (props: any) => {
  const location = useLocation();
  const { search } = location;
  const { translate } = useTranslation();
  const { mode } = qs.parse(search, { ignoreQueryPrefix: true });
  const navigate = useNavigate();
  const viewMode =
    mode && mode !== "undefined" ? mode.toString() : VIEW_MODE.MANAGE_PIPELINE;

  useEffect(() => {
    props?.actSetPageName(translate("sidebar.pipeline"));
  }, [translate]);

  const onChangeViewMode = (nextMode: string) => {
    navigate(`/dashboard/pipeline?mode=${nextMode}`);
  };

  return (
    <PipelinePageWrapper>
      <title>{translate("sidebar.pipeline")}</title>

      <div className="tab">
        <Tabs
          activeKey={viewMode}
          items={[
            {
              key: VIEW_MODE.MANAGE_PIPELINE,
              label: translate("sidebar.pipeline"),
            },
            {
              key: VIEW_MODE.HISTORY,
              label: translate("pipelineHistory.history"),
            },
          ]}
          onChange={onChangeViewMode}
        />
      </div>

      {viewMode === VIEW_MODE.MANAGE_PIPELINE && <ManagePipeline />}
      {viewMode === VIEW_MODE.HISTORY && <History />}
    </PipelinePageWrapper>
  );
};

export default connect((_state: RootState) => ({}), { actSetPageName })(
  PipelinePage,
);
