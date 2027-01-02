import { useState, useEffect, useRef } from "react";
import { Form, Row, Col } from "antd";
import { connect } from "react-redux";
import { useNavigate } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import { RootState } from "@/redux/store";
import { actSetMasterKeyUnlocked } from "@/redux/session";
import { LAST_ROUTE_BEFORE_LOCK_KEY } from "@/config/constant";
import {
  useTranslation,
  useCheckMasterPasswordExists,
  useSetupMasterPassword,
  useVerifyMasterPassword,
  useResetMasterPassword,
} from "@/hook";
import { darkTheme } from "@/style/theme";
import ShooptingStarBg from "@/component/ShootingStarBg";
import backgroundImg from "@/asset/dot-bg-1.png";
import LoadingFallback from "@/route/LoadingFallback";
import Mascot, { UNLOCK_SECONDS } from "@/component/Mascot";
import UnlockForm from "./UnlockForm";
import ResetForm from "./ResetForm";
import CreateForm from "./CreateForm";
import { MasterPasswordPageWrapper, MasterPasswordFormWrapper } from "./style";

// TEMP_AUTH_BYPASS — local testing only, revert before committing/shipping.
const TEMP_SKIP_AUTH_FOR_TESTING = true;

const MASCOT_SIZE = 170;

enum UnlockView {
  Unlock = "unlock",
  Change = "change",
}

const MasterPasswordPage = (props: any) => {
  const { token, user, isMasterKeyUnlocked, isAuthPending } = props;
  // TEMP_AUTH_BYPASS — no real user here, a fixed email is used for the salt
  const email =
    user?.email ||
    (TEMP_SKIP_AUTH_FOR_TESTING ? "trancongtr1071997@gmail.com" : undefined);
  const [createForm] = Form.useForm();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [unlockView, setUnlockView] = useState<UnlockView>(UnlockView.Unlock);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const unlockTimerRef = useRef(0);
  const [shakeKey, setShakeKey] = useState(0);

  const { translate } = useTranslation();
  const navigate = useNavigate();

  const flinchMascot = () => {
    setShakeKey((count) => count + 1);
  };

  const { isChecking, isSetupMode } = useCheckMasterPasswordExists();
  const {
    loading: setupLoading,
    isSuccess: setupSuccess,
    errorMessage: setupError,
    setupMasterPassword,
  } = useSetupMasterPassword();
  const {
    loading: verifyLoading,
    isSuccess: verifySuccess,
    errorMessage: verifyError,
    verifyMasterPassword,
  } = useVerifyMasterPassword();
  const {
    loading: resetLoading,
    isSuccess: resetSuccess,
    errorMessage: resetError,
    resetMasterPassword,
  } = useResetMasterPassword();

  const isBtnLoading = setupLoading || verifyLoading || resetLoading;

  // Prevent double navigation: success effects set this before dispatching
  // actSetMasterKeyUnlocked, so the isMasterKeyUnlocked effect won't re-fire.
  const didNavigateRef = useRef(false);
  const navigateAfterUnlock = () => {
    if (didNavigateRef.current) {
      return;
    }

    didNavigateRef.current = true;
    const lastRoute = sessionStorage.getItem(LAST_ROUTE_BEFORE_LOCK_KEY);
    sessionStorage.removeItem(LAST_ROUTE_BEFORE_LOCK_KEY);
    navigate(lastRoute || "/dashboard/home", { replace: true });
  };

  useEffect(() => {
    if (TEMP_SKIP_AUTH_FOR_TESTING) {
      return;
    }

    if (isAuthPending) {
      return;
    }

    if (!token) {
      navigate("/", { replace: true });
    }
  }, [token, isAuthPending, navigate]);

  useEffect(() => {
    if (isMasterKeyUnlocked) {
      navigateAfterUnlock();
    }
  }, [isMasterKeyUnlocked]);

  const unlockAndNavigate = () => {
    props.actSetMasterKeyUnlocked(true);
    navigateAfterUnlock();
  };

  useEffect(() => {
    if (!setupSuccess && !verifySuccess && !resetSuccess) {
      return;
    }

    setIsUnlocking(true);
    unlockTimerRef.current = window.setTimeout(
      unlockAndNavigate,
      UNLOCK_SECONDS * 1000,
    );
  }, [setupSuccess, verifySuccess, resetSuccess]);

  useEffect(() => {
    return () => {
      window.clearTimeout(unlockTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (setupError) {
      setErrorMessage(setupError);
      flinchMascot();
    }
  }, [setupError]);

  useEffect(() => {
    if (verifyError) {
      setErrorMessage(verifyError);
      flinchMascot();
    }
  }, [verifyError]);

  useEffect(() => {
    if (resetError) {
      setErrorMessage(resetError);
      flinchMascot();
    }
  }, [resetError]);

  const clearErrorMessage = () => {
    if (errorMessage) {
      setErrorMessage(null);
    }
  };

  const onSignOut = () => {
    navigate("/logout", { replace: true });
  };

  const onSubmitCreateForm = async () => {
    try {
      const values = createForm.getFieldsValue();
      const password = values?.masterPassword;
      errorMessage && setErrorMessage(null);

      if (!password) {
        flinchMascot();
        if (!isSetupMode) {
          setErrorMessage(translate("masterPassword.required"));
          return;
        }
        createForm.setFields([
          {
            name: "masterPassword",
            errors: [translate("masterPassword.required")],
          },
        ]);
        return;
      }

      if (isSetupMode) {
        const confirmPassword = values?.confirmPassword;
        if (!confirmPassword) {
          flinchMascot();
          createForm.setFields([
            {
              name: "confirmPassword",
              errors: [translate("masterPassword.confirmRequired")],
            },
          ]);
          return;
        }
        if (password !== confirmPassword) {
          flinchMascot();
          createForm.setFields([
            {
              name: "confirmPassword",
              errors: [translate("masterPassword.mismatch")],
            },
          ]);
          return;
        }
        setupMasterPassword(password, email);
      } else {
        verifyMasterPassword(password, email);
      }
    } catch {}
  };

  const onSubmitChangeForm = async (values: {
    newPassword?: string;
    confirmNewPassword?: string;
  }) => {
    setErrorMessage(null);
    const newPwd = values?.newPassword;
    const confirmPwd = values?.confirmNewPassword;

    if (!newPwd) {
      return;
    }
    if (!confirmPwd) {
      return;
    }
    if (newPwd !== confirmPwd) {
      return;
    }

    resetMasterPassword(newPwd, email);
  };

  const showUnlockForm = !isSetupMode && unlockView === UnlockView.Unlock;
  const showChangeForm = !isSetupMode && unlockView === UnlockView.Change;

  return (
    <ThemeProvider theme={darkTheme}>
      {isChecking ? (
        <LoadingFallback />
      ) : (
        <MasterPasswordPageWrapper>
          <ShooptingStarBg shouldAnimate={false} />

          <div className="main">
            <div className="form-column">
              <div className="form-mascot">
                <Mascot
                  size={MASCOT_SIZE}
                  shakeKey={shakeKey}
                  isDissolving={isUnlocking}
                />
              </div>

              {showUnlockForm && (
                <UnlockForm
                  form={createForm}
                  onSubmit={onSubmitCreateForm}
                  loading={isBtnLoading || isUnlocking}
                  isSuccess={isUnlocking}
                  shakeKey={shakeKey}
                  errorMessage={errorMessage}
                  onResetClick={() => {
                    setErrorMessage(null);
                    setUnlockView(UnlockView.Change);
                  }}
                  onPasswordChange={clearErrorMessage}
                  onSignOutClick={onSignOut}
                />
              )}

              {!showUnlockForm && (
                <MasterPasswordFormWrapper>
                  <div className="heading">
                    <span>
                      {isSetupMode
                        ? translate("masterPassword.setupHeading")
                        : showChangeForm
                          ? translate("masterPassword.changeHeading")
                          : translate("masterPassword.unlockHeading")}
                    </span>
                  </div>

                  <div className="form">
                    <Row justify="center">
                      <Col span={24}>
                        {isSetupMode && (
                          <CreateForm
                            form={createForm}
                            onSubmit={onSubmitCreateForm}
                            loading={isBtnLoading || isUnlocking}
                            isSuccess={isUnlocking}
                            shakeKey={shakeKey}
                            errorMessage={errorMessage}
                            onSignOutClick={onSignOut}
                            onPasswordChange={clearErrorMessage}
                          />
                        )}

                        {showChangeForm && (
                          <ResetForm
                            onSubmit={onSubmitChangeForm}
                            loading={isBtnLoading || isUnlocking}
                            isSuccess={isUnlocking}
                            shakeKey={shakeKey}
                            onInvalid={flinchMascot}
                            errorMessage={errorMessage}
                            onBack={() => {
                              setErrorMessage(null);
                              setUnlockView(UnlockView.Unlock);
                            }}
                          />
                        )}
                      </Col>
                    </Row>
                  </div>
                </MasterPasswordFormWrapper>
              )}
            </div>

            <div className="background-1" />
            <div className="background-2" />
          </div>

          <img className="background-3" src={backgroundImg} alt="" />
        </MasterPasswordPageWrapper>
      )}
    </ThemeProvider>
  );
};

export default connect(
  (state: RootState) => ({
    token: state?.Auth?.token,
    user: state?.Auth?.user,
    isMasterKeyUnlocked: state?.Session?.isMasterKeyUnlocked,
    isAuthPending: state?.Auth?.isAuthPending,
  }),
  {
    actSetMasterKeyUnlocked,
  },
)(MasterPasswordPage);
