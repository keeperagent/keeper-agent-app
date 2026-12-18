import { useEffect } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { actSetPageName } from "@/redux/layout";
import { useTranslation } from "@/hook";
import { SchedulePageWrapper } from "./style";
import ManageSchedule from "./ManageSchedule";

const SchedulePage = (props: any) => {
  const { translate } = useTranslation();

  useEffect(() => {
    props?.actSetPageName(translate("sidebar.schedule"));
  }, [translate]);

  return (
    <SchedulePageWrapper>
      <title>{translate("sidebar.schedule")}</title>

      <ManageSchedule />
    </SchedulePageWrapper>
  );
};

export default connect((_state: RootState) => ({}), { actSetPageName })(
  SchedulePage,
);
