import { useEffect, useMemo, useRef, useState } from "react";
import _ from "lodash";
import { Alert, Button } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import { connect } from "react-redux";
import type { Edge, Node } from "@xyflow/react";
import { RootState } from "@/redux/store";
import { actSaveSelectedWorkflow } from "@/redux/workflow";
import {
  actSetEdges,
  actSetNodes,
  actSetWorkflowAgentPanelOpen,
  IUndoRedo,
} from "@/redux/workflowRunner";
import {
  actSetAgentReferences,
  actClearAgentReferences,
  IWorkflowAgentReferences,
} from "@/redux/workflowAgent";
import type { ICampaign, IWorkflow, IWorkflowVariable } from "@/electron/type";
import { useTranslation, useUpdateWorkflow, useWorkflowAgent } from "@/hook";
import AgentConversation from "@/component/WorkflowAgent/AgentConversation";
import ProposalCard from "@/component/WorkflowAgent/ProposalCard";
import {
  layoutCreatedWorkflow,
  placePatchedWorkflow,
} from "@/component/WorkflowAgent/applyProposal";
import {
  type DropdownOption,
  useReferenceWorkflows,
} from "@/component/WorkflowAgent/useReferenceWorkflows";
import { getCanvasSignature } from "@/component/WorkflowAgent/canvasSignature";
import { CloseIcon } from "@/component/Icon";
import TokenUsageBadge from "@/component/AgentChatView/TokenUsageBadge";
import { checkCanvasEmpty } from "@/electron/workflowAgent/session";
import { InteractionKind } from "@/electron/workflowAgent/interaction/pendingInteractions";
import {
  ProposalKind,
  type ProposalPayload,
} from "@/electron/workflowAgent/proposal";
import StartScreen from "./StartScreen";
import Composer from "./Composer";
import { PanelWrapper } from "./style";

const CANVAS_SYNC_DELAY_MS = 300;

type IProps = {
  onProposalApplied?: (proposal: ProposalPayload) => void;
  isOpen: boolean;
  flowData: IUndoRedo | null;
  selectedWorkflow: IWorkflow | null;
  selectedCampaign: ICampaign | null;
  actSetWorkflowAgentPanelOpen: (payload: boolean) => void;
  actSetNodes: (payload: { nodes: Node[]; saveHistory: boolean }) => void;
  actSetEdges: (payload: { edges: Edge[]; saveHistory: boolean }) => void;
  actSaveSelectedWorkflow: (payload: IWorkflow | null) => void;
  agentReferencesByWorkflowId: Record<number, IWorkflowAgentReferences>;
  actSetAgentReferences: (payload: {
    workflowId: number;
    references: IWorkflowAgentReferences;
  }) => void;
  actClearAgentReferences: (payload: number[]) => void;
};

const keepExisting = (ids: number[], options: DropdownOption[]): number[] => {
  if (options.length === 0) {
    return ids;
  }
  return ids.filter((id) => options.some((option) => option.value === id));
};

const WorkflowAgentPanel = (props: IProps) => {
  const { isOpen, flowData, selectedWorkflow, selectedCampaign } = props;
  const { translate } = useTranslation();
  const agent = useWorkflowAgent();
  const { updateWorkflow } = useUpdateWorkflow();
  const { workflowOptions: allWorkflowOptions, groupOptions } =
    useReferenceWorkflows(isOpen);
  const workflowOptions = allWorkflowOptions.filter(
    (option) => option.value !== selectedWorkflow?.id,
  );
  const [input, setInput] = useState("");
  const savedReferences = selectedWorkflow?.id
    ? props.agentReferencesByWorkflowId?.[selectedWorkflow.id]
    : undefined;
  const referenceWorkflowIds = keepExisting(
    savedReferences?.workflowIds || [],
    allWorkflowOptions,
  );
  const referenceGroupIds = keepExisting(
    savedReferences?.groupIds || [],
    groupOptions,
  );
  // the canvas when the proposal arrived
  const [proposalSignature, setProposalSignature] = useState("");
  const textAreaRef = useRef<TextAreaRef>(null);
  const present = flowData?.present || { nodes: [], edges: [] };
  const canvasSignature = useMemo(
    () => getCanvasSignature(present.nodes || [], present.edges || []),
    [present],
  );
  const isStale =
    Boolean(proposalSignature) && proposalSignature !== canvasSignature;
  const selectedNodes = (present.nodes || []).filter((node) => node.selected);
  const isCanvasEmpty = checkCanvasEmpty(present.nodes || []);
  const isStartScreen = isCanvasEmpty && agent.messages.length === 0;
  const hasConversation = agent.messages.length > 0 || agent.isRunning;
  const isModelMissing = agent.modelReady !== null && !agent.modelReady.ready;
  const interactionKind = agent.interaction?.kind;
  // an open question or plan takes typed text
  const canType = !agent.isRunning || Boolean(agent.interaction);

  // each workflow has its own conversation, switching workflow in the editor starts a fresh session
  const workflowId = selectedWorkflow?.id;
  const loadedWorkflowIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (!workflowId || loadedWorkflowIdRef.current === workflowId) {
      return;
    }
    if (loadedWorkflowIdRef.current !== null) {
      agent.reset();
    }
    loadedWorkflowIdRef.current = workflowId;
    agent.loadConversation(workflowId);
  }, [workflowId]);

  useEffect(() => {
    if (isOpen) {
      agent.checkReady();
    }
  }, [isOpen]);

  useEffect(() => {
    if (
      interactionKind === InteractionKind.ASK_USER &&
      document.activeElement === document.body
    ) {
      textAreaRef.current?.focus();
    }
  }, [agent.interaction?.id]);

  useEffect(() => {
    if (!agent.isRunning) {
      return;
    }
    const timeout = setTimeout(() => {
      agent.updateCanvas({ nodes: present.nodes, edges: present.edges });
    }, CANVAS_SYNC_DELAY_MS);

    return () => {
      clearTimeout(timeout);
    };
  }, [present, agent.isRunning]);

  useEffect(() => {
    setProposalSignature(agent.proposal ? canvasSignature : "");
  }, [agent.proposal]);

  const onSend = () => {
    const text = input.trim();
    if (!text) {
      return;
    }
    if (agent.interaction) {
      agent.reply(text);
      setInput("");
      return;
    }

    agent.run({
      input: text,
      workflowId: selectedWorkflow?.id,
      campaignId: selectedCampaign?.id,
      selectedNodeIds: isCanvasEmpty
        ? []
        : selectedNodes.map((node) => node.id),
      referenceWorkflowIds,
      referenceGroupIds,
      canvas: { nodes: present.nodes, edges: present.edges },
    });
    setInput("");
  };

  // new variables of a created graph join the workflow's variables
  const saveCreatedVariables = (addedVariables: IWorkflowVariable[]) => {
    if (!selectedWorkflow?.id || addedVariables.length === 0) {
      return;
    }
    const listVariable = _.uniqBy(
      [...(selectedWorkflow.listVariable || []), ...addedVariables],
      "variable",
    ).filter((item) => item.variable);
    updateWorkflow({ id: selectedWorkflow.id, listVariable } as IWorkflow);
    props.actSaveSelectedWorkflow({ ...selectedWorkflow, listVariable });
  };

  const onAccept = () => {
    const proposal = agent.proposal;
    if (!proposal || isStale) {
      return;
    }
    if (proposal.kind === ProposalKind.REPLACE) {
      const { nodes, edges } = layoutCreatedWorkflow(proposal);
      props.actSetNodes({ nodes, saveHistory: true });
      props.actSetEdges({ edges, saveHistory: false });
      saveCreatedVariables(proposal.compiled.variables);
      agent.clearProposal();
      props.onProposalApplied?.(proposal);
      return;
    }

    const { nodes, edges } = placePatchedWorkflow(proposal, present.nodes);
    props.actSetNodes({ nodes, saveHistory: true });
    props.actSetEdges({ edges, saveHistory: false });
    agent.clearProposal();
    props.onProposalApplied?.(proposal);
  };

  const getComposerPlaceholder = () => {
    if (interactionKind === InteractionKind.ASK_USER) {
      return translate("workflowAgent.answerPlaceholder");
    }
    if (interactionKind === InteractionKind.SUBMIT_PLAN) {
      return translate("workflowAgent.changePlanPlaceholder");
    }
    if (isCanvasEmpty) {
      return translate("workflowAgent.describePlaceholder");
    }
    if (selectedNodes.length > 0) {
      return translate("workflowAgent.selectedNodesPlaceholder");
    }
    return translate("workflowAgent.editPlaceholder");
  };

  const getSendLabel = () => {
    if (interactionKind === InteractionKind.SUBMIT_PLAN) {
      return translate("workflowAgent.changePlan");
    }
    if (isStartScreen) {
      return translate("workflowAgent.build");
    }
    return translate("workflowAgent.send");
  };

  const onPickStarter = (text: string) => {
    setInput(text);
    textAreaRef.current?.focus();
  };

  const onDeselectNode = (nodeId: string) => {
    props.actSetNodes({
      nodes: present.nodes.map((node) => {
        if (node.id !== nodeId) {
          return node;
        }
        return { ...node, selected: false };
      }),
      saveHistory: false,
    });
  };

  const onChangeReferences = (references: IWorkflowAgentReferences) => {
    if (!selectedWorkflow?.id) {
      return;
    }
    props.actSetAgentReferences({
      workflowId: selectedWorkflow.id,
      references,
    });
  };

  const onResetChat = () => {
    if (selectedWorkflow?.id) {
      props.actClearAgentReferences([selectedWorkflow.id]);
    }
    agent.reset(selectedWorkflow?.id);
  };

  return (
    <PanelWrapper style={isOpen ? undefined : { display: "none" }}>
      <div className="panel-header">
        <Button
          type="text"
          size="small"
          className="panel-close"
          aria-label={translate("close")}
          onClick={() => props.actSetWorkflowAgentPanelOpen(false)}
          icon={<CloseIcon width={15} height={15} color="currentColor" />}
        />
      </div>

      <div className="panel-body">
        {isModelMissing && (
          <Alert
            type="warning"
            showIcon
            message={translate("workflowAgent.noModel")}
            description={agent.modelReady?.reason}
          />
        )}

        <AgentConversation
          agent={agent}
          startScreen={
            agent.messages.length === 0 &&
            !agent.isRunning &&
            !agent.proposal && (
              <StartScreen
                isCanvasEmpty={isCanvasEmpty}
                hasSelection={selectedNodes.length > 0}
                onPick={onPickStarter}
              />
            )
          }
          proposalCard={
            agent.proposal && (
              <ProposalCard
                proposal={agent.proposal}
                isStale={isStale}
                onAccept={onAccept}
                onDiscard={agent.clearProposal}
              />
            )
          }
        />

        <Composer
          textAreaRef={textAreaRef}
          value={input}
          onChange={setInput}
          onSend={onSend}
          onStop={agent.stop}
          placeholder={getComposerPlaceholder()}
          sendLabel={getSendLabel()}
          canType={canType}
          canSend={Boolean(input.trim()) && !isModelMissing}
          isRunning={agent.isRunning}
          canReset={hasConversation}
          referenceWorkflowIds={referenceWorkflowIds}
          referenceGroupIds={referenceGroupIds}
          workflowOptions={workflowOptions}
          groupOptions={groupOptions}
          canPickReferences={Boolean(selectedWorkflow?.id) && canType}
          onChangeReferences={onChangeReferences}
          onReset={onResetChat}
          selectedNodes={isCanvasEmpty ? [] : selectedNodes}
          onDeselectNode={onDeselectNode}
        />

        {agent.turnUsage && (
          <div className="usage">
            <TokenUsageBadge turnUsage={agent.turnUsage} />
          </div>
        )}
      </div>
    </PanelWrapper>
  );
};

export default connect(
  (state: RootState) => ({
    isOpen: state?.WorkflowRunner?.isWorkflowAgentPanelOpen,
    flowData: state?.WorkflowRunner?.flowData,
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
    selectedCampaign: state?.Campaign?.selectedCampaign,
    agentReferencesByWorkflowId:
      state?.WorkflowAgent?.agentReferencesByWorkflowId,
  }),
  {
    actSetWorkflowAgentPanelOpen,
    actSetNodes,
    actSetEdges,
    actSaveSelectedWorkflow,
    actSetAgentReferences,
    actClearAgentReferences,
  },
)(WorkflowAgentPanel);
