import { useEffect, useRef } from "react";
import { App } from "antd";
import { connect } from "react-redux";
import { uid } from "uid";
import { LOG_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import { actAppendLog } from "@/redux/systemLog";
import { formatDurationBetween, formatTimeToDate } from "@/service/util";

const POPUP_SECONDS = 5 * 60;

type IProps = {
  actAppendLog: (payload: { id: string; message: string }) => void;
};

const NetworkListener = (props: IProps) => {
  const { notification } = App.useApp();
  const { translate } = useTranslation();
  const offlineSinceRef = useRef(0);

  useEffect(() => {
    const writeLog = (message: string, type: LOG_TYPE) => {
      props.actAppendLog({
        id: uid(15),
        message: JSON.stringify({ message, type }),
      });
    };

    const onOffline = () => {
      const now = Date.now();
      offlineSinceRef.current = now;
      writeLog("Internet offline", LOG_TYPE.WARNING);
      notification.warning({
        title: translate("notification"),
        description: `${translate("offline")}. ${formatTimeToDate(now)}`,
        duration: POPUP_SECONDS,
      });
    };

    const onOnline = () => {
      const now = Date.now();
      const offlineSince = offlineSinceRef.current;
      offlineSinceRef.current = 0;
      let message = "Internet back online";
      if (offlineSince) {
        message = `${message} (was off for ${formatDurationBetween(offlineSince, now)})`;
      }
      writeLog(message, LOG_TYPE.SUCCESS);
      notification.success({
        title: translate("notification"),
        description: `${translate("online")}. ${formatTimeToDate(now)}`,
        duration: POPUP_SECONDS,
      });
    };

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [notification, translate]);

  return null;
};

export default connect(null, { actAppendLog })(NetworkListener);
