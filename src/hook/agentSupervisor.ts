import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { MESSAGE } from "@/electron/constant";
import { actSaveAgentSupervisorState } from "@/redux/agentSupervisor";
import type { AppDispatch } from "@/redux/store";

const useAgentSupervisorSync = () => {
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    const unsubscribeChanged = window?.electron?.on(
      MESSAGE.AGENT_SUPERVISOR_CHANGED,
      (_event: any, payload: any) => {
        dispatch(actSaveAgentSupervisorState(payload));
      },
    );

    const unsubscribeSnapshot = window?.electron?.on(
      MESSAGE.GET_AGENT_SUPERVISOR_STATE_RES,
      (_event: any, payload: any) => {
        if (payload?.data) {
          dispatch(actSaveAgentSupervisorState(payload.data));
        }
      },
    );
    window?.electron?.send(MESSAGE.GET_AGENT_SUPERVISOR_STATE);

    return () => {
      unsubscribeChanged?.();
      unsubscribeSnapshot?.();
    };
  }, [dispatch]);
};

export { useAgentSupervisorSync };
