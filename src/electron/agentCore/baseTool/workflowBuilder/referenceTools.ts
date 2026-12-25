// list_reference_workflows and get_reference_workflow.
import _ from "lodash";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { SORT_ORDER, TOOL_KEYS } from "@/electron/constant";
import { workflowDB } from "@/electron/database/workflow";
import { safeStringify } from "@/electron/agentCore/utils";
import type { IWorkflow } from "@/electron/type";
import type { WorkflowAgentSession } from "@/electron/workflowAgent/session";
import {
  abstractWorkflow,
  listWorkflowTypes,
} from "@/electron/workflowAgent/toolOutput";
import { parseWorkflowData } from "@/electron/workflowAgent/service/dataSources";

const RECENT_WORKFLOW_COUNT = 30;
const NEWEST_FIRST = { field: "updateAt", order: SORT_ORDER.DESC };

const loadCandidates = async (
  session: WorkflowAgentSession,
): Promise<{ chosen: boolean; workflows: IWorkflow[] }> => {
  const { referenceWorkflowIds, referenceGroupIds } = session;
  const workflows: IWorkflow[] = [];
  if (referenceWorkflowIds.length > 0) {
    const [chosenWorkflows, err] =
      await workflowDB.getListWorkflowById(referenceWorkflowIds);
    if (err) {
      throw err;
    }
    workflows.push(...(chosenWorkflows || []));
  }

  for (const groupId of referenceGroupIds) {
    const [groupResult, err] = await workflowDB.getListWorkflow(
      1,
      RECENT_WORKFLOW_COUNT,
      undefined,
      NEWEST_FIRST,
      groupId,
    );
    if (err) {
      throw err;
    }
    workflows.push(...(groupResult?.data || []));
  }
  if (workflows.length > 0) {
    return { chosen: true, workflows };
  }
  const [recentResult, err] = await workflowDB.getListWorkflow(
    1,
    RECENT_WORKFLOW_COUNT,
    undefined,
    NEWEST_FIRST,
  );
  if (err) {
    throw err;
  }
  return { chosen: false, workflows: recentResult?.data || [] };
};

export const listReferenceWorkflowsTool = (session: WorkflowAgentSession) =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.LIST_REFERENCE_WORKFLOWS,
    description:
      "List the user's workflows that may serve as references for this request (the workflows and groups they chose, else their recent ones). " +
      "Read the best one or two with get_reference_workflow. Use references for structure, conventions and selectors; never copy values.",
    schema: z.object({}) as any,
    func: async () => {
      const { chosen, workflows } = await loadCandidates(session);
      const items = _.uniqBy(workflows, "id")
        .filter((workflow) => workflow.id !== session.workflowId)
        .map((workflow) => {
          const types = listWorkflowTypes(parseWorkflowData(workflow.data));
          return {
            id: workflow.id,
            name: workflow.name,
            types,
          };
        })
        .filter((item) => item.types.length > 0);
      return safeStringify({ chosenByUser: chosen, items });
    },
  });

const getSchema = z.object({ id: z.number().int().positive() });

export const getReferenceWorkflowTool = () =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.GET_REFERENCE_WORKFLOW,
    description:
      "One reference workflow, abstracted: step order, types, names, browser selectors, skip conditions, branches and variable names. " +
      "Amounts, addresses and RPC groups are placeholders such as <amount>; secrets are removed.",
    schema: getSchema as any,
    func: async ({ id }: z.infer<typeof getSchema>) => {
      const [workflow, err] = await workflowDB.getOneWorkflow(id);
      if (err) {
        throw err;
      }
      if (!workflow) {
        return safeStringify({ error: `Workflow ${id} not found` });
      }
      return safeStringify({
        id: workflow.id,
        name: workflow.name,
        ...abstractWorkflow(parseWorkflowData(workflow.data)),
      });
    },
  });
