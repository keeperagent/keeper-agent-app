import { useState, useEffect, useRef } from "react";
import { Form, Input, Row, Col, Alert } from "antd";
import { connect } from "react-redux";
import { useLazyQuery } from "@apollo/client/react";
import { useNavigate } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import { RootState } from "@/redux/store";
import { QuerySignIn, QueryLoginAppWithGoogle } from "@/api/auth";
import {
  useTranslation,
  useGetPreference,
  useAuthStorage,
  useOpenExternalLink,
} from "@/hook";
import { RESPONSE_CODE } from "@/config/constant";
import { actSetIsFullscreen } from "@/redux/workflowRunner";
import {
  actUserSignIn,
  actSetLastVerifyTime,
  actSetErrorTime,
  actSetErrorCount,
} from "@/redux/auth";
import { darkTheme } from "@/style/theme";
import { PrimaryButton, GoogleAuthButton } from "@/component/Button";
import { PasswordInput } from "@/component/Input";
import Mascot, { UNLOCK_SECONDS } from "@/component/Mascot";
import { MESSAGE } from "@/electron/constant";
import { LoginFormWrapper, LoginColumn } from "./style";

const LANDING_PAGE_URL = "https://keeperagent.com";
const MASCOT_SIZE = 170;

const LoginForm = (props: any) => {
  const { preference, token } = props;
  const [form] = Form.useForm();
  const [isBtnLoading, setBtnLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { translate } = useTranslation();
  const { getPreference } = useGetPreference();
  const { saveAuthToken } = useAuthStorage();
  const navigate = useNavigate();
  const { openExternalLink } = useOpenExternalLink();
  const [shakeKey, setShakeKey] = useState(0);
  const hadErrorRef = useRef(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const signInTimerRef = useRef(0);

  useEffect(() => {
    return () => {
      window.clearTimeout(signInTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const hasError = Boolean(errorMessage) && !isBtnLoading;
    if (hasError && !hadErrorRef.current) {
      setShakeKey((count) => count + 1);
    }
    hadErrorRef.current = hasError;
  }, [errorMessage, isBtnLoading]);

  useEffect(() => {
    if (token) {
      navigate("/master-password", { replace: true });
    }
  }, [token, navigate]);

  useEffect(() => {
    getPreference();
  }, []);

  const [actSignIn, signInResponse] = useLazyQuery(QuerySignIn, {
    fetchPolicy: "network-only",
  });

  const [actLoginWithGoogle, loginWithGoogleResponse] = useLazyQuery(
    QueryLoginAppWithGoogle,
  );

  useEffect(() => {
    const handleGoogleAuthCode = (_event: any, payload: any) => {
      onLoginWithGoogle(payload?.code);
    };

    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_GOOGLE_AUTH_CODE,
      handleGoogleAuthCode,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const completeSignIn = (token: string, userInfo: any) => {
    props.actUserSignIn({
      user: userInfo,
      token,
    });
    saveAuthToken(token, userInfo);

    props?.actSetLastVerifyTime(new Date().getTime());
    props?.actSetErrorTime(0);
    props?.actSetErrorCount(0);
  };

  const startSignIn = (token: string, userInfo: any) => {
    setIsSigningIn(true);
    signInTimerRef.current = window.setTimeout(
      () => completeSignIn(token, userInfo),
      UNLOCK_SECONDS * 1000,
    );
  };

  const clearErrorMessage = () => {
    if (errorMessage) {
      setErrorMessage(null);
    }
  };

  const flinchMascot = () => {
    setShakeKey((count) => count + 1);
  };

  const onSubmitForm = async () => {
    const password = form.getFieldValue("password");
    if (!password) {
      form.setFields([
        {
          name: "password",
          errors: [translate("login.passwordEmptyError")],
        },
      ]);
    }
    try {
      const { email } = await form.validateFields(["email"]);
      if (!password) {
        flinchMascot();
        return;
      }
      errorMessage && setErrorMessage(null);

      setBtnLoading(true);
      actSignIn({
        variables: {
          email,
          password,
          isAdmin: false,
          deviceId: preference?.deviceId || "",
        },
      });
    } catch (err: any) {
      if (err?.errorFields) {
        flinchMascot();
        return;
      }
      console.log(`Login error: ${err?.message}`);
    }
  };

  useEffect(() => {
    const { data, loading, called, error } = signInResponse;
    const resData = (data as any)?.signIn as any;

    if (called && !loading) {
      const userInfo = resData?.data;
      const token = resData?.token;

      if (userInfo && token) {
        errorMessage && setErrorMessage(null);
        startSignIn(token, userInfo);
      }

      if (resData?.code === RESPONSE_CODE.PERMISSON_DENIED) {
        setErrorMessage(translate("login.permissionDenied"));
      } else if (resData?.code === RESPONSE_CODE.ERROR) {
        setErrorMessage(translate("login.error"));
      } else if (resData?.code === RESPONSE_CODE.OBJECT_NOT_FOUND) {
        setErrorMessage(translate("login.objectNotFound"));
      }

      setBtnLoading(false);
    }

    if (error) {
      setBtnLoading(false);
      setErrorMessage(translate("login.errorCanNotLogin"));
    }
  }, [signInResponse]);

  useEffect(() => {
    const { data, loading, called, error } = loginWithGoogleResponse;
    const resData = (data as any)?.loginAppWithGoogle as any;

    if (called && !loading) {
      const userInfo = resData?.data;
      const token = resData?.token;

      if (userInfo && token) {
        errorMessage && setErrorMessage(null);
        startSignIn(token, userInfo);
      }

      if (resData?.code === RESPONSE_CODE.PERMISSON_DENIED) {
        setErrorMessage(translate("login.permissionDenied"));
      } else if (resData?.code === RESPONSE_CODE.ERROR) {
        setErrorMessage(translate("login.error"));
      } else if (resData?.code === RESPONSE_CODE.OBJECT_NOT_FOUND) {
        setErrorMessage(translate("login.objectNotFound"));
      }
    }

    if (error) {
      console.log(`Login error: ${error.message}`);
    }
  }, [loginWithGoogleResponse]);

  const onLoginWithGoogle = (authorizationCode: string) => {
    actLoginWithGoogle({
      variables: {
        authorizationCode,
        deviceId: preference?.deviceId || "",
      },
    });
  };

  const onOpenLoginWithGoogleLink = () => {
    openExternalLink(`${LANDING_PAGE_URL}/app-login`);
  };

  const onOpenSignupPage = () => {
    openExternalLink(`${LANDING_PAGE_URL}/sign-up`);
  };

  const onOpenForgotPasswordPage = () => {
    openExternalLink(`${LANDING_PAGE_URL}/forgot-password`);
  };

  return (
    <ThemeProvider theme={darkTheme}>
      <LoginColumn>
        <div className="login-mascot">
          <Mascot
            size={MASCOT_SIZE}
            shakeKey={shakeKey}
            isDissolving={isSigningIn}
          />
        </div>

        <LoginFormWrapper>
          <div className="heading">
            <span>{translate("login.heading")}</span>
          </div>

          <div className="form">
            <Row justify="center">
              <Col span={24}>
                <Form layout="vertical" form={form} requiredMark={false}>
                  <Row justify="center" style={{ marginBottom: "1rem" }}>
                    <Col span={24}>
                      <Form.Item
                        label="Email"
                        rules={[
                          {
                            required: true,
                            message: translate("login.emailEmptyError"),
                          },
                          {
                            type: "email",
                            message: translate("login.emailInvalidError"),
                          },
                        ]}
                        normalize={(value: string) =>
                          value?.toLocaleLowerCase()
                        }
                        name="email"
                      >
                        <Input
                          placeholder="your@gmail.com"
                          className="custom-input"
                          size="large"
                          allowClear
                          onChange={clearErrorMessage}
                          onPressEnter={onSubmitForm}
                        />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Row justify="center" style={{ marginBottom: "1rem" }}>
                    <Col span={24}>
                      <Form.Item
                        label={translate("password")}
                        colon={true}
                        className="password"
                      >
                        <PasswordInput
                          name="password"
                          extendClass="password"
                          onChange={clearErrorMessage}
                          onPressEnter={(event) => {
                            event?.preventDefault();
                            onSubmitForm();
                          }}
                        />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Row justify="center">
                    <Col span={24}>
                      <PrimaryButton
                        text={translate("login")}
                        pendingText={translate("login.signingIn")}
                        successText={translate("login.signedIn")}
                        isPending={isBtnLoading}
                        isSuccess={isSigningIn}
                        shakeKey={shakeKey}
                        onClick={onSubmitForm}
                      />
                    </Col>
                  </Row>

                  <div className="oauth-signin">
                    <div className="label">
                      <span>{translate("or")}</span>
                    </div>

                    <GoogleAuthButton
                      onClick={onOpenLoginWithGoogleLink}
                      text="Sign in with Google"
                    />
                  </div>

                  {!isBtnLoading && errorMessage && (
                    <Row style={{ marginTop: "2rem", width: "100%" }}>
                      <Alert
                        title={errorMessage}
                        type="error"
                        showIcon
                        style={{ width: "100%", borderColor: "transparent" }}
                      />
                    </Row>
                  )}
                </Form>
              </Col>
            </Row>
          </div>

          <div className="footer">
            <div className="sign-up" onClick={onOpenSignupPage}>
              {translate("login.needAnAccount")}
            </div>
            <div className="forget-password" onClick={onOpenForgotPasswordPage}>
              {translate("login.forgotPassword")}
            </div>
          </div>
        </LoginFormWrapper>
      </LoginColumn>
    </ThemeProvider>
  );
};

export default connect(
  (state: RootState) => ({
    preference: state?.Preference?.preference,
    token: state?.Auth?.token,
  }),
  {
    actSetIsFullscreen,
    actUserSignIn,
    actSetLastVerifyTime,
    actSetErrorTime,
    actSetErrorCount,
  },
)(LoginForm);
