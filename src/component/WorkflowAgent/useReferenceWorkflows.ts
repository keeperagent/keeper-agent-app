import { useEffect, useState } from "react";
import { MESSAGE } from "@/electron/constant";
import { useIpcAction } from "@/hook/useIpcAction";

type WorkflowOrGroup = { id?: number; name: string };
export type DropdownOption = { label: string; value: number };

const toDropdownOptions = (items: WorkflowOrGroup[]): DropdownOption[] =>
  items
    .filter((item) => item.id)
    .map((item) => ({ label: item.name, value: item.id as number }));

export const useReferenceWorkflows = (reload: unknown = null) => {
  const [workflowOptions, setWorkflowOptions] = useState<DropdownOption[]>([]);
  const [groupOptions, setGroupOptions] = useState<DropdownOption[]>([]);

  const { execute: getReferenceWorkflows } = useIpcAction(
    MESSAGE.GET_WORKFLOW_AGENT_REFERENCES,
    MESSAGE.GET_WORKFLOW_AGENT_REFERENCES_RES,
    {
      onSuccess: (payload) => {
        setWorkflowOptions(toDropdownOptions(payload?.data?.workflows || []));
        setGroupOptions(toDropdownOptions(payload?.data?.groups || []));
      },
    },
  );

  useEffect(() => {
    getReferenceWorkflows();
  }, [reload]);

  return { workflowOptions, groupOptions };
};
