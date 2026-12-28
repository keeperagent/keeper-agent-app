import { useEffect, useState, useRef, Fragment } from "react";
import { Badge, Button, Progress, Tour, TourProps } from "antd";
import { connect } from "react-redux";
import qs from "qs";
import { useLocation } from "react-router-dom";
import { RootState } from "@/redux/store";
import {
  useDownloadBrowser,
  useGetFolderStatistic,
  useGetPreference,
  useTranslation,
} from "@/hook";
import { IDownloadStatus } from "@/redux/browser";
import { Wrapper } from "./style";

type IProps = {
  downloadStatus: IDownloadStatus;
};

const BrowserDownload = (props: IProps) => {
  const { downloadStatus } = props;
  const { translate } = useTranslation();

  const [isTourOpen, setTourOpen] = useState(false);
  const ref1 = useRef(null);

  const { loading, isExist, downloadBrowser } = useDownloadBrowser();
  const { getFolderStatistic: getBrowserFolderStatistic } =
    useGetFolderStatistic("browser");
  const { getPreference } = useGetPreference();

  const location = useLocation();
  const { search } = location;
  const { showTour } = qs.parse(search, { ignoreQueryPrefix: true });
  const isInstalled = isExist || downloadStatus?.isAvailable;

  useEffect(() => {
    let timeoutId: any = null;
    if (showTour && !isInstalled) {
      timeoutId = setTimeout(() => {
        setTourOpen(true);
      }, 500);
    } else {
      setTourOpen(false);
    }

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [showTour, isInstalled]);

  useEffect(() => {
    if (downloadStatus?.isDone && downloadStatus?.isAvailable) {
      getBrowserFolderStatistic(2);
      getPreference();
    }
  }, [downloadStatus]);

  const onDownload = () => {
    downloadBrowser();
  };

  const onCloseTour = () => {
    setTourOpen(false);
  };

  const steps: TourProps["steps"] = [
    {
      title: translate("tour.clickToDownloadBrowser"),
      description: translate("tour.downloadBrowserDescription"),
      target: () => ref1.current,
      nextButtonProps: {
        children: translate("gotit"),
      },
    },
  ];

  return (
    <Wrapper>
      <Fragment>
        {!isInstalled && (
          <div className="status-row">
            <div className="status-info">
              <Fragment>
                <Badge status="error" />
                <span>{translate("home.notDownloadedYet")}</span>
              </Fragment>
            </div>

            <Button
              size="small"
              type="primary"
              onClick={onDownload}
              ref={ref1}
              loading={loading || downloadStatus?.isProcessing}
            >
              {translate("browser.download")}
            </Button>
          </div>
        )}

        {downloadStatus?.isProcessing && (
          <Progress
            percent={Math.round(
              (downloadStatus?.downloadedBytes * 100) /
                downloadStatus?.totalBytes,
            )}
            strokeColor="var(--color-success)"
            strokeLinecap="butt"
            status="active"
            style={{ marginTop: "var(--margin-top)" }}
          />
        )}
      </Fragment>

      <Tour
        open={isTourOpen}
        onClose={onCloseTour}
        steps={steps}
        type="primary"
      />
    </Wrapper>
  );
};

export default connect((state: RootState) => ({
  downloadStatus: state?.Browser?.downloadStatus,
}))(BrowserDownload);
