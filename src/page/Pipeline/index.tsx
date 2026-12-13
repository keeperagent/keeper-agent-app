import { useEffect } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { actSetPageName } from "@/redux/layout";
import { useTranslation } from "@/hook";
import { PipelinePageWrapper } from "./style";
import ManagePipeline from "./ManagePipeline";

const PipelinePage = (props: any) => {
  const { translate } = useTranslation();

  useEffect(() => {
    props?.actSetPageName(translate("sidebar.pipeline"));
  }, [translate]);

  return (
    <PipelinePageWrapper>
      <title>{translate("sidebar.pipeline")}</title>

      <ManagePipeline />
    </PipelinePageWrapper>
  );
};

export default connect((_state: RootState) => ({}), { actSetPageName })(
  PipelinePage,
);
