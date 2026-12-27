import { useEffect, useState } from "react";
import { Tabs } from "antd";
import { connect } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import qs from "qs";
import { RootState } from "@/redux/store";
import { actSetPageName } from "@/redux/layout";
import { useTranslation } from "@/hook";
import { TabRow } from "@/style/layout";
import { PipelinePageWrapper } from "./style";
import ManagePipeline from "./ManagePipeline";
import History from "./History";
import PipelineStats from "./PipelineStats";

export const VIEW_MODE = {
  MANAGE_PIPELINE: "MANAGE_PIPELINE",
  HISTORY: "HISTORY",
};

const PipelinePage = (props: any) => {
  const [actionContainer, setActionContainer] = useState<HTMLElement | null>(
    null,
  );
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

      <PipelineStats />

      <TabRow>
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

        <div className="tab-action" ref={setActionContainer} />
      </TabRow>

      {viewMode === VIEW_MODE.MANAGE_PIPELINE && (
        <ManagePipeline actionContainer={actionContainer} />
      )}
      {viewMode === VIEW_MODE.HISTORY && (
        <History actionContainer={actionContainer} />
      )}
    </PipelinePageWrapper>
  );
};

export default connect((_state: RootState) => ({}), { actSetPageName })(
  PipelinePage,
);
