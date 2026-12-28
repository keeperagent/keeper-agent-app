import { useState } from "react";
import { MESSAGE } from "@/electron/constant";
import { IDashboardStats } from "@/electron/type";
import { useIpcAction } from "./useIpcAction";

const useGetDashboardStats = () => {
  const [data, setData] = useState<IDashboardStats | null>(null);
  const { execute, loading } = useIpcAction(
    MESSAGE.GET_DASHBOARD_STATS,
    MESSAGE.GET_DASHBOARD_STATS_RES,
    {
      onSuccess: (payload: any) => setData(payload?.data || null),
    },
  );
  const getDashboardStats = () => execute({});

  return { data, loading, getDashboardStats };
};

export { useGetDashboardStats };
