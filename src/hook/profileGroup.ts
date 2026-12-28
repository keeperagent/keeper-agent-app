import { message } from "antd";
import { useState } from "react";
import { MESSAGE } from "@/electron/constant";
import {
  actSaveGetListProfileGroup,
  actSaveSelectedProfileGroup,
  actSaveCreateProfileGroup,
  actSaveUpdateProfileGroup,
} from "@/redux/profileGroup";
import type { IpcGetListProfileGroupPayload } from "@/electron/ipcTypes";
import { IProfileGroup, IProfileStats } from "@/electron/type";
import { useTranslation } from "./useTranslation";
import { useIpcAction } from "./useIpcAction";

const useGetListProfileGroup = () => {
  const { execute: getListProfileGroup, loading } =
    useIpcAction<IpcGetListProfileGroupPayload>(
      MESSAGE.GET_LIST_PROFILE_GROUP,
      MESSAGE.GET_LIST_PROFILE_GROUP_RES,
      {
        onSuccess: (payload, dispatch) =>
          dispatch(actSaveGetListProfileGroup(payload?.data)),
      },
    );
  return { loading, getListProfileGroup };
};

const useGetProfileStats = () => {
  const [data, setData] = useState<IProfileStats | null>(null);
  const { execute, loading } = useIpcAction(
    MESSAGE.GET_PROFILE_STATS,
    MESSAGE.GET_PROFILE_STATS_RES,
    {
      onSuccess: (payload: any) => setData(payload?.data || null),
    },
  );
  const getProfileStats = () => execute({});

  return { data, loading, getProfileStats };
};

const useGetOneProfileGroup = () => {
  const { execute, loading } = useIpcAction(
    MESSAGE.GET_ONE_PROFILE_GROUP,
    MESSAGE.GET_ONE_PROFILE_GROUP_RES,
    {
      onSuccess: (payload, dispatch) =>
        dispatch(actSaveSelectedProfileGroup(payload?.data)),
    },
  );
  const getOneProfileGroup = (id: number) => execute({ id });
  return { loading, getOneProfileGroup };
};

const useDeleteProfileGroup = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.DELETE_PROFILE_GROUP,
    MESSAGE.DELETE_PROFILE_GROUP_RES,
    {
      onError: (error) => message.error(error),
    },
  );
  const deleteProfileGroup = (listGroupId: number[]) =>
    execute({ data: listGroupId });
  return { deleteProfileGroup, loading, isSuccess };
};

const useUpdateProfileGroup = () => {
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.UPDATE_PROFILE_GROUP,
    MESSAGE.UPDATE_PROFILE_GROUP_RES,
    {
      onSuccess: (payload, dispatch) =>
        dispatch(actSaveUpdateProfileGroup(payload?.data)),
      onError: (error) => message.error(error),
    },
  );
  const updateProfileGroup = (data: IProfileGroup) => execute({ data });
  return { updateProfileGroup, loading, isSuccess };
};

const useCreateProfileGroup = () => {
  const { translate } = useTranslation();
  const [createdData, setCreatedData] = useState<IProfileGroup | null>(null);
  const { execute, loading, isSuccess } = useIpcAction(
    MESSAGE.CREATE_PROFILE_GROUP,
    MESSAGE.CREATE_PROFILE_GROUP_RES,
    {
      onSuccess: (payload, dispatch) => {
        setCreatedData(payload?.data);
        dispatch(actSaveCreateProfileGroup(payload?.data));
      },
      onError: (error) => message.error(error || translate("dataDuplicate")),
    },
  );

  const createProfileGroup = (data: IProfileGroup) => execute({ data });
  return { createProfileGroup, loading, isSuccess, createdData };
};

export {
  useGetProfileStats,
  useGetListProfileGroup,
  useDeleteProfileGroup,
  useUpdateProfileGroup,
  useCreateProfileGroup,
  useGetOneProfileGroup,
};
