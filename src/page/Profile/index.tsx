import { useState, useEffect } from "react";
import { Tabs } from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import qs from "qs";
import { connect } from "react-redux";
import { actSetPageName } from "@/redux/layout";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { TabRow } from "@/style/layout";
import { PageWrapper } from "./style";
import { VIEW_MODE } from "./constant";
import ProfileGroup from "./ProfileGroup";
import ManageProfile from "./ManageProfile";

const ProfilePage = (props: any) => {
  const [viewMode, setViewMode] = useState(VIEW_MODE.PROFILE_GROUP);
  const [actionContainer, setActionContainer] = useState<HTMLElement | null>(
    null,
  );
  const location = useLocation();
  const { search } = location;
  const { mode, groupID, groupMode } = qs.parse(search, {
    ignoreQueryPrefix: true,
  });
  const navigate = useNavigate();
  const { translate } = useTranslation();

  useEffect(() => {
    props?.actSetPageName("Profile");
  }, []);

  useEffect(() => {
    setViewMode(
      mode && mode !== "undefined" ? mode?.toString() : VIEW_MODE.PROFILE_GROUP,
    );
  }, [mode]);

  const onChangeViewMode = (mode: any) => {
    navigate(
      `/dashboard/profile?group=${groupID}&mode=${mode}&groupMode=${groupMode}`,
    );
  };

  return (
    <PageWrapper>
      <title>Profile</title>

      <TabRow>
        <Tabs
          activeKey={viewMode}
          items={[
            {
              key: VIEW_MODE.PROFILE_GROUP,
              label: translate("profile.profileGroup"),
            },
            {
              key: VIEW_MODE.PROFILE,
              label: translate("profile.allProfile"),
            },
          ]}
          onChange={onChangeViewMode}
        />

        <div className="tab-action" ref={setActionContainer} />
      </TabRow>

      <div className="tab-content">
        {viewMode === VIEW_MODE.PROFILE ? (
          <ManageProfile actionContainer={actionContainer} />
        ) : (
          <ProfileGroup actionContainer={actionContainer} />
        )}
      </div>
    </PageWrapper>
  );
};

export default connect((_state: RootState) => ({}), { actSetPageName })(
  ProfilePage,
);
