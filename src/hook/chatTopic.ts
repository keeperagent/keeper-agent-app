import { useCallback, useEffect, useRef, useState } from "react";
import { message } from "antd";
import { MESSAGE } from "@/electron/constant";
import type {
  IpcGetListChatTopicPayload,
  IpcIdPayload,
  IpcRenameChatTopicPayload,
} from "@/electron/ipcTypes";
import type { IChatTopicList } from "@/electron/type";
import { actRemoveTopicContext } from "@/redux/agent";
import { useIpcAction } from "./useIpcAction";

const useGetListChatTopic = () => {
  const [data, setData] = useState<IChatTopicList | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorProfileId, setErrorProfileId] = useState<number | null>(null);
  const requestIdRef = useRef("");
  const requestProfileIdRef = useRef<number | null>(null);

  useEffect(() => {
    const handleList = (_event: any, payload: any) => {
      if (payload?.requestId !== requestIdRef.current) {
        return;
      }
      setLoading(false);
      setError(payload.error || "");
      setErrorProfileId(payload.error ? requestProfileIdRef.current : null);
      if (payload.data) {
        setData(payload.data);
      }
    };
    const unsubscribe = window?.electron?.on(
      MESSAGE.GET_LIST_CHAT_TOPIC_RES,
      handleList,
    );
    return () => {
      unsubscribe?.();
    };
  }, []);

  const getListChatTopic = useCallback(
    (payload: Omit<IpcGetListChatTopicPayload, "requestId">) => {
      requestIdRef.current = crypto.randomUUID();
      requestProfileIdRef.current = payload.agentProfileId;
      setLoading(true);
      window?.electron?.send(MESSAGE.GET_LIST_CHAT_TOPIC, {
        ...payload,
        requestId: requestIdRef.current,
      });
    },
    [],
  );

  return { data, loading, error, errorProfileId, getListChatTopic };
};

const useRenameChatTopic = () => {
  const { execute, loading, isSuccess } =
    useIpcAction<IpcRenameChatTopicPayload>(
      MESSAGE.RENAME_CHAT_TOPIC,
      MESSAGE.RENAME_CHAT_TOPIC_RES,
      { onError: (errorMessage) => message.error(errorMessage) },
    );

  const renameChatTopic = (id: number, title: string) => execute({ id, title });

  return { loading, isSuccess, renameChatTopic };
};

const useDeleteChatTopic = () => {
  const { execute, loading, isSuccess } = useIpcAction<IpcIdPayload>(
    MESSAGE.DELETE_CHAT_TOPIC,
    MESSAGE.DELETE_CHAT_TOPIC_RES,
    {
      onSuccess: (payload, dispatch) =>
        dispatch(actRemoveTopicContext(payload.data.id)),
      onError: (errorMessage) => message.error(errorMessage),
    },
  );

  const deleteChatTopic = (id: number) => execute({ id });

  return { loading, isSuccess, deleteChatTopic };
};

const useChatTopicChange = (
  agentProfileId: number | null,
  onChange: () => void,
) => {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const handleTopicChange = (_event: any, payload: any) => {
      if (payload?.agentProfileId === agentProfileId) {
        onChangeRef.current();
      }
    };
    const listUnsubscribe = [
      window?.electron?.on(MESSAGE.CHAT_TOPIC_CHANGED, handleTopicChange),
      window?.electron?.on(MESSAGE.AGENT_SUPERVISOR_CHANGED, () =>
        onChangeRef.current(),
      ),
    ];
    return () => {
      listUnsubscribe.forEach((unsubscribe) => unsubscribe?.());
    };
  }, [agentProfileId]);
};

export {
  useGetListChatTopic,
  useRenameChatTopic,
  useDeleteChatTopic,
  useChatTopicChange,
};
