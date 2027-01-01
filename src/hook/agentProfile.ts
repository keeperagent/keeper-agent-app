import { useRef, useState } from "react";
import { message } from "antd";
import { MESSAGE } from "@/electron/constant";
import {
  IAgentProfile,
  IAgentProfileListItem,
  IAgentHistoryItem,
  IAgentHistoryResponse,
  IGetListResponse,
} from "@/electron/type";
import {
  actSaveGetListAgentProfile,
  actSaveCreateAgentProfile,
  actSaveUpdateAgentProfile,
  actSaveDeleteAgentProfile,
} from "@/redux/agentProfile";
import type {
  IpcGetListAgentProfilePayload,
  IpcGetListAgentProfileSortedByLastMessagePayload,
  IpcGetOneAgentProfilePayload,
  IpcGetAgentProfileEncryptKeyPayload,
  IpcCreateAgentProfilePayload,
  IpcUpdateAgentProfilePayload,
  IpcDeletePayload,
  IpcGetAgentProfileMemoryPayload,
  IpcSaveAgentProfileMemoryPayload,
  IpcGetAgentProfileHistoryPayload,
} from "@/electron/ipcTypes";
import { useIpcAction } from "./useIpcAction";

const useGetListAgentProfile = () => {
  const {
    execute: getListAgentProfile,
    loading,
    isSuccess,
  } = useIpcAction<IpcGetListAgentProfilePayload>(
    MESSAGE.GET_LIST_AGENT_PROFILE,
    MESSAGE.GET_LIST_AGENT_PROFILE_RES,
    {
      onSuccess: (payload, dispatch) =>
        dispatch(actSaveGetListAgentProfile(payload?.data)),
    },
  );

  return { loading, isSuccess, getListAgentProfile };
};

const useGetListAgentProfileSortedByLastMessage = () => {
  const [data, setData] =
    useState<IGetListResponse<IAgentProfileListItem> | null>(null);

  const { execute, loading, isSuccess } =
    useIpcAction<IpcGetListAgentProfileSortedByLastMessagePayload>(
      MESSAGE.GET_LIST_AGENT_PROFILE_SORTED_BY_LAST_MESSAGE,
      MESSAGE.GET_LIST_AGENT_PROFILE_SORTED_BY_LAST_MESSAGE_RES,
      {
        onSuccess: (payload) => setData(payload?.data || null),
      },
    );

  const getListAgentProfileSortedByLastMessage = (
    page: number,
    pageSize: number,
    searchText?: string,
  ) => execute({ page, pageSize, searchText });

  return {
    loading,
    isSuccess,
    data,
    getListAgentProfileSortedByLastMessage,
  };
};

const useGetOneAgentProfile = () => {
  const [data, setData] = useState<IAgentProfile | null>(null);
  const requestedIdRef = useRef<number | null>(null);

  const { execute, loading, isSuccess } =
    useIpcAction<IpcGetOneAgentProfilePayload>(
      MESSAGE.GET_ONE_AGENT_PROFILE,
      MESSAGE.GET_ONE_AGENT_PROFILE_RES,
      {
        onSuccess: (payload) => {
          const profile = payload?.data || null;
          if (profile && profile.id !== requestedIdRef.current) {
            return;
          }
          setData(profile);
        },
      },
    );

  const getOneAgentProfile = (id: number) => {
    requestedIdRef.current = id;
    execute({ id });
  };

  return { loading, isSuccess, data, getOneAgentProfile };
};

const useCreateAgentProfile = () => {
  const { execute, loading, isSuccess } =
    useIpcAction<IpcCreateAgentProfilePayload>(
      MESSAGE.CREATE_AGENT_PROFILE,
      MESSAGE.CREATE_AGENT_PROFILE_RES,
      {
        onSuccess: (payload, dispatch) => {
          if (payload?.data) {
            dispatch(actSaveCreateAgentProfile(payload.data));
          }
        },
        onError: (errorMessage) => {
          message.error(errorMessage);
        },
      },
    );

  const createAgentProfile = (data: Partial<IAgentProfile>) =>
    execute({ data });

  return { loading, isSuccess, createAgentProfile };
};

const useUpdateAgentProfile = () => {
  const { execute, loading, isSuccess } =
    useIpcAction<IpcUpdateAgentProfilePayload>(
      MESSAGE.UPDATE_AGENT_PROFILE,
      MESSAGE.UPDATE_AGENT_PROFILE_RES,
      {
        onSuccess: (payload, dispatch) => {
          if (payload?.data) {
            dispatch(actSaveUpdateAgentProfile(payload.data));
          }
        },
        onError: (errorMessage) => {
          message.error(errorMessage);
        },
      },
    );

  const updateAgentProfile = (data: IAgentProfile) => execute({ data });

  return { loading, isSuccess, updateAgentProfile };
};

const useDeleteAgentProfile = () => {
  const pendingIdRef = useRef<number | null>(null);

  const { execute, loading, isSuccess } = useIpcAction<IpcDeletePayload>(
    MESSAGE.DELETE_AGENT_PROFILE,
    MESSAGE.DELETE_AGENT_PROFILE_RES,
    {
      onSuccess: (_payload, dispatch) => {
        if (pendingIdRef.current != null) {
          dispatch(actSaveDeleteAgentProfile(pendingIdRef.current));
          pendingIdRef.current = null;
        }
      },
      onError: (errorMessage) => {
        message.error(errorMessage);
      },
    },
  );

  const deleteAgentProfile = (id: number) => {
    pendingIdRef.current = id;
    execute({ data: [id] });
  };

  return { loading, isSuccess, deleteAgentProfile };
};

const useGetAgentProfileMemory = () => {
  const [content, setContent] = useState<string>("");

  const { execute, loading, isSuccess } =
    useIpcAction<IpcGetAgentProfileMemoryPayload>(
      MESSAGE.GET_AGENT_PROFILE_MEMORY,
      MESSAGE.GET_AGENT_PROFILE_MEMORY_RES,
      {
        onSuccess: (payload) => setContent(payload?.data || ""),
      },
    );

  const getAgentProfileMemory = (agentProfileId: number) =>
    execute({ agentProfileId });

  return { loading, isSuccess, content, getAgentProfileMemory };
};

const useSaveAgentProfileMemory = () => {
  const { execute, loading, isSuccess } =
    useIpcAction<IpcSaveAgentProfileMemoryPayload>(
      MESSAGE.SAVE_AGENT_PROFILE_MEMORY,
      MESSAGE.SAVE_AGENT_PROFILE_MEMORY_RES,
      { onError: (error) => message.error(error) },
    );

  const saveAgentProfileMemory = (agentProfileId: number, content: string) =>
    execute({ agentProfileId, content });

  return { loading, isSuccess, saveAgentProfileMemory };
};

const useGetAgentProfileHistory = () => {
  const [listItem, setListItem] = useState<IAgentHistoryItem[]>([]);
  const [nextCursor, setNextCursor] = useState<number | undefined>(undefined);
  const [isLoadedMore, setLoadedMore] = useState(false);

  const { execute, loading } = useIpcAction<IpcGetAgentProfileHistoryPayload>(
    MESSAGE.GET_AGENT_PROFILE_HISTORY,
    MESSAGE.GET_AGENT_PROFILE_HISTORY_RES,
    {
      onSuccess: (payload: any) => {
        const response: IAgentHistoryResponse | undefined = payload?.data;
        const items = response?.items || [];
        setListItem((previous) =>
          isLoadedMore ? [...previous, ...items] : items,
        );
        setNextCursor(response?.nextCursor);
      },
      deps: [isLoadedMore],
    },
  );

  const getAgentProfileHistory = (agentProfileId: number, pageSize: number) => {
    setLoadedMore(false);
    setListItem([]);
    setNextCursor(undefined);
    execute({ agentProfileId, pageSize });
  };
  const loadMoreAgentProfileHistory = (
    agentProfileId: number,
    pageSize: number,
  ) => {
    setLoadedMore(true);
    execute({ agentProfileId, pageSize, cursor: nextCursor });
  };

  return {
    loading,
    listItem,
    hasMore: nextCursor !== undefined,
    getAgentProfileHistory,
    loadMoreAgentProfileHistory,
  };
};

const useGetWorkflowAgentSystemPrompt = () => {
  const [systemPrompt, setSystemPrompt] = useState<string | null>(null);

  const { execute: fetchSystemPrompt, loading } = useIpcAction(
    MESSAGE.GET_WORKFLOW_AGENT_SYSTEM_PROMPT,
    MESSAGE.GET_WORKFLOW_AGENT_SYSTEM_PROMPT_RES,
    {
      onSuccess: (payload: any) =>
        setSystemPrompt(payload?.data?.systemPrompt || ""),
    },
  );

  return { systemPrompt, loading, fetchSystemPrompt };
};

const useGetMainAgentSystemPrompt = () => {
  const [systemPrompt, setSystemPrompt] = useState<string | null>(null);

  const { execute: fetchSystemPrompt, loading } = useIpcAction(
    MESSAGE.DASHBOARD_AGENT_GET_MAIN_SYSTEM_PROMPT,
    MESSAGE.DASHBOARD_AGENT_GET_MAIN_SYSTEM_PROMPT_RES,
    {
      onSuccess: (payload: any) =>
        setSystemPrompt(payload?.data?.systemPrompt ?? null),
    },
  );

  return { systemPrompt, loading, fetchSystemPrompt };
};

const useGetAgentProfileEncryptKey = () => {
  const [encryptKey, setEncryptKey] = useState<string>("");

  const { execute, loading } =
    useIpcAction<IpcGetAgentProfileEncryptKeyPayload>(
      MESSAGE.GET_AGENT_PROFILE_ENCRYPT_KEY,
      MESSAGE.GET_AGENT_PROFILE_ENCRYPT_KEY_RES,
      {
        onSuccess: (payload) => setEncryptKey(payload?.encryptKey || ""),
      },
    );

  const getAgentProfileEncryptKey = (id: number) => {
    setEncryptKey("");
    execute({ id });
  };

  return { loading, encryptKey, getAgentProfileEncryptKey };
};

export {
  useGetListAgentProfile,
  useGetListAgentProfileSortedByLastMessage,
  useGetOneAgentProfile,
  useCreateAgentProfile,
  useUpdateAgentProfile,
  useDeleteAgentProfile,
  useGetAgentProfileMemory,
  useSaveAgentProfileMemory,
  useGetAgentProfileHistory,
  useGetMainAgentSystemPrompt,
  useGetWorkflowAgentSystemPrompt,
  useGetAgentProfileEncryptKey,
};
