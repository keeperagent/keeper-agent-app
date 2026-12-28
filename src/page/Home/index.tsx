import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { IPreference } from "@/electron/type";
import Dashboard from "./Dashboard";
import Welcome from "./Welcome";

type IProps = {
  preference: IPreference | null;
};

// new users see the welcome page until the setup is finished or skipped
const HomePage = ({ preference }: IProps) => {
  if (!preference) {
    return null;
  }

  return preference.isSetupDone ? <Dashboard /> : <Welcome />;
};

export default connect((state: RootState) => ({
  preference: state?.Preference?.preference,
}))(HomePage);
