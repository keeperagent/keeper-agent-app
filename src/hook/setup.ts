import { message } from "antd";
import { MESSAGE } from "@/electron/constant";
import { actSaveSetupStatus } from "@/redux/setup";
import { useIpcAction } from "./useIpcAction";
import { useGetPreference } from "./preference";

const useGetSetupStatus = () => {
  const { execute, loading } = useIpcAction(
    MESSAGE.GET_SETUP_STATUS,
    MESSAGE.GET_SETUP_STATUS_RES,
    {
      onSuccess: (payload, dispatch) =>
        dispatch(actSaveSetupStatus(payload?.data)),
      onError: (error) => message.error(error),
    },
  );
  const getSetupStatus = () => execute({});

  return { loading, getSetupStatus };
};

// the Dashboard shows after this, because the new preference has isSetupDone
const useFinishSetup = () => {
  const { getPreference } = useGetPreference();
  const { execute, loading } = useIpcAction(
    MESSAGE.FINISH_SETUP,
    MESSAGE.FINISH_SETUP_RES,
    {
      onSuccess: () => getPreference(),
      onError: (error) => message.error(error),
    },
  );
  const finishSetup = () => execute({});

  return { loading, finishSetup };
};

export { useGetSetupStatus, useFinishSetup };
