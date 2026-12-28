import { Button, Progress } from "antd";
import { useTranslation } from "@/hook";
import { IDownloadStatus } from "@/redux/browser";

type IProps = {
  downloadStatus: IDownloadStatus;
  loading: boolean;
  onDownload: () => void;
};

const ChromeDownload = (props: IProps) => {
  const { downloadStatus, loading, onDownload } = props;
  const { translate } = useTranslation();
  const { downloadedBytes = 0, totalBytes = 0, isProcessing } = downloadStatus;
  const percent = totalBytes
    ? Math.round((downloadedBytes * 100) / totalBytes)
    : 0;

  if (loading || isProcessing) {
    return (
      <div className="action">
        <Progress
          percent={percent}
          strokeColor="var(--color-success)"
          status="active"
        />
        <div className="note">{translate("welcome.chrome.downloading")}</div>
      </div>
    );
  }

  return (
    <div className="action">
      <Button type="primary" onClick={onDownload}>
        {translate("welcome.chrome.button")}
      </Button>
    </div>
  );
};

export default ChromeDownload;
