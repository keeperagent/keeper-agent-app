import { useEffect } from "react";
import { connect } from "react-redux";
import { useNavigate } from "react-router-dom";
import { RootState } from "@/redux/store";

const RedirectPage = (props: any) => {
  const { children, token } = props;
  const navigate = useNavigate();

  useEffect(() => {
    if (token) {
      // not one more step in the history: going back from home must not come here again
      navigate("/dashboard/home", { replace: true });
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
