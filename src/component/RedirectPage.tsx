import { useEffect } from "react";
import { connect } from "react-redux";
import { useNavigate } from "react-router-dom";
import { RootState } from "@/redux/store";

// TEMP_AUTH_BYPASS — local testing only, revert before committing/shipping.
// Mirrors the flag in route/RequireAuth.tsx; set both to false to restore
// the real login flow.
const TEMP_SKIP_AUTH_FOR_TESTING = true;

const RedirectPage = (props: any) => {
  const { children, token } = props;
  const navigate = useNavigate();

  useEffect(() => {
    if (token || TEMP_SKIP_AUTH_FOR_TESTING) {
      navigate("/dashboard/home");
    }
  }, [token]);

  return children;
};

export default connect(
  (state: RootState) => ({
    token: state?.Auth?.token,
  }),
  {},
)(RedirectPage);
