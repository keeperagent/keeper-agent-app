import { Fragment, useCallback, useEffect, useState } from "react";
import { Button } from "antd";
import { connect } from "react-redux";
import { useNavigate } from "react-router-dom";
import Mascot from "@/component/Mascot";
import { IPreference, ISetupStatus } from "@/electron/type";
import {
  useDownloadBrowser,
  useFinishSetup,
  useGetSetupStatus,
  useOnExecutionUpdated,
  useTranslation,
} from "@/hook";
import { IDownloadStatus } from "@/redux/browser";
import { actSetPageName } from "@/redux/layout";
import { actSetWasIncomplete } from "@/redux/setup";
import { RootState } from "@/redux/store";
import ChromeDownload from "./ChromeDownload";
import OptionalCard from "./OptionalCard";
import StepItem from "./StepItem";
import WelcomeSkeleton from "./WelcomeSkeleton";
import {
  getListOptionalStep,
  getListStep,
  getStepText,
  IStep,
  StepKey,
} from "./util";
import { Wrapper } from "./style";

const MASCOT_SIZE = 96;
const ALL_SET_MASCOT_SIZE = 150;

type IProps = {
  status: ISetupStatus | null;
  wasIncomplete: boolean;
  preference: IPreference | null;
  downloadStatus: IDownloadStatus;
  actSetPageName: (payload: string) => void;
  actSetWasIncomplete: (payload: boolean) => void;
};

const Welcome = (props: IProps) => {
  const { status, wasIncomplete, preference, downloadStatus } = props;
  const { translate } = useTranslation();
  const navigate = useNavigate();
  const [clickedKey, setClickedKey] = useState<StepKey | null>(null);

  const { getSetupStatus } = useGetSetupStatus();
  const { finishSetup, loading: isFinishing } = useFinishSetup();
  const { downloadBrowser, loading: isDownloadLoading } = useDownloadBrowser();

  const listStep = status ? getListStep(status, preference) : [];
  const listOptionalStep = status
    ? getListOptionalStep(status, preference)
    : [];
  const doneCount = listStep.filter((step) => step.isDone).length;
  const nextKey = listStep.find((step) => !step.isDone)?.key;
  const isAllDone = Boolean(status) && !nextKey;
  const openKey = clickedKey || nextKey;

  useEffect(() => {
    props.actSetPageName(translate("sidebar.dashboard"));
  }, [translate]);

  const refreshStatus = useCallback(() => {
    getSetupStatus();
  }, []);
  useOnExecutionUpdated(refreshStatus);

  useEffect(() => {
    refreshStatus();
  }, []);

  useEffect(() => {
    setClickedKey(null);
  }, [nextKey]);

  useEffect(() => {
    if (!status) {
      return;
    }
    if (!isAllDone) {
      props.actSetWasIncomplete(true);
    } else if (!wasIncomplete) {
      finishSetup();
    }
  }, [status, isAllDone]);

  const onOpenLink = (step: IStep) => {
    if (step.link) {
      navigate(step.link);
    }
  };

  const renderAction = (step: IStep) => {
    if (step.key === StepKey.CHROME) {
      return (
        <ChromeDownload
          downloadStatus={downloadStatus}
          loading={isDownloadLoading}
          onDownload={downloadBrowser}
        />
      );
    }
    return (
      <div className="action">
        <Button type="primary" onClick={() => onOpenLink(step)}>
          {translate(getStepText(step).button)}
        </Button>
      </div>
    );
  };

  if (isAllDone && wasIncomplete) {
    return (
      <Wrapper className="all-set">
        <Mascot size={ALL_SET_MASCOT_SIZE} />
        <h1 className="page-title">{translate("welcome.allSet.title")}</h1>
        <p className="subtitle">{translate("welcome.allSet.description")}</p>
        <Button
          type="primary"
          className="open-dashboard"
          loading={isFinishing}
          onClick={finishSetup}
        >
          {translate("welcome.allSet.button")}
        </Button>
      </Wrapper>
    );
  }

  const isLoading = !status || isAllDone;

  return (
    <Wrapper>
      <title>{translate("sidebar.dashboard")}</title>
      <Mascot size={MASCOT_SIZE} />
      <h1 className="page-title">{translate("welcome.title")}</h1>
      <p className="subtitle">{translate("welcome.subtitle")}</p>

      {isLoading ? (
        <Fragment>
          <div className="progress" />
          <WelcomeSkeleton />
        </Fragment>
      ) : (
        <Fragment>
          <div className="progress">
            {listStep.map((step, index) => (
              <span
                key={step.key}
                className={index < doneCount ? "segment done" : "segment"}
              />
            ))}
            <span className="progress-text">
              {translate("welcome.progress")
                .replace("{done}", String(doneCount))
                .replace("{total}", String(listStep.length))}
            </span>
          </div>

          <div className="list-step">
            {listStep.map((step, index) => (
              <StepItem
                key={step.key}
                step={step}
                index={index}
                isOpen={step.key === openKey}
                onOpen={() => setClickedKey(step.key)}
              >
                {renderAction(step)}
              </StepItem>
            ))}
          </div>

          <div className="optional-label">{translate("welcome.optional")}</div>
          <div className="list-optional">
            {listOptionalStep.map((step) => (
              <OptionalCard
                key={step.key}
                step={step}
                onClick={() => onOpenLink(step)}
              />
            ))}
          </div>
        </Fragment>
      )}

      <Button
        type="text"
        className="skip"
        loading={isFinishing}
        onClick={finishSetup}
      >
        {translate("welcome.skip")}
      </Button>
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    status: state?.Setup?.status,
    wasIncomplete: state?.Setup?.wasIncomplete,
    preference: state?.Preference?.preference,
    downloadStatus: state?.Browser?.downloadStatus,
  }),
  { actSetPageName, actSetWasIncomplete },
)(Welcome);
