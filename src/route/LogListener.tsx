import { useEffect } from "react";
import { connect } from "react-redux";
import { MESSAGE } from "@/electron/constant";
import { actAppendLogs, IRawLog } from "@/redux/systemLog";

type IProps = {
  actAppendLogs: (payload: IRawLog[]) => void;
};

// Receives the logs of the backend on every page. LogViewer only shows them
const LogListener = (props: IProps) => {
  useEffect(() => {
    const handler = (_event: any, payload: any) => {
      const batch = payload?.data;
      if (Array.isArray(batch)) {
        props.actAppendLogs(batch);
      }
    };

    const unsubscribe = window?.electron?.on(MESSAGE.LOG_BATCH, handler);
    window?.electron?.send(MESSAGE.START_LOG, {});
    return () => {
      unsubscribe?.();
    };
  }, []);

  return null;
};

export default connect(null, { actAppendLogs })(LogListener);
