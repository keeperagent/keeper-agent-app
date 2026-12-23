import { useEffect, useState } from "react";
import { MESSAGE } from "@/electron/constant";
import { useIpcAction } from "@/hook/useIpcAction";

type WorkflowOrGroup = { id: number; name: string };
export type DropdownOption = { label: string; value: number };

const toDropdownOptions = (items: WorkflowOrGroup[]): DropdownOption[] =>
  items.map((item) => ({ label: item.name, value: item.id }));

export const useReferenceWorkflows = (isOpen: boolean) => {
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
    if (isOpen) {
      getReferenceWorkflows();
    }
  }, [isOpen]);

  return { workflowOptions, groupOptions };
};
