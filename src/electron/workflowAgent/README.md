# Workflow Agent

Builds and edits workflows from a chat message. It never runs a workflow or moves funds: it sends a proposal, and the user decides.

- **Skills** are advice the agent reads. **Rules** are code inside the validate tools, so the agent cannot skip them.
- **Tools** are thin: each one calls a function in `workflowAgent/`, where the work is done.

Paths start at `src/`. Short paths: `workflowAgent/` and `agentCore/` are in `src/electron/`, `workflowBuilder/` is in `agentCore/baseTool/`.

## 1. From the chat to the agent

```text
User: "Open app.uniswap.org, connect MetaMask and swap 0.01 ETH to USDC"
  │
  ▼
useWorkflowAgent                            ← hook/workflowAgent.ts
  │  IPC message WORKFLOW_AGENT_RUN
  ▼
workflowAgentController                     ← electron/controller/workflowAgent.ts
  │
  ▼
workflowAgentBridge.run                     ← electron/chatGateway/workflowAgentBridge.ts
  │  hides secrets in the message (redactSecrets), loads the chat history
  ▼
createWorkflowAgent                         ← agentCore/workflowAgent.ts
  ├─ createLLM                                 the model chosen by the user
  ├─ buildWorkflowAgentPrompt               ← workflowAgent/prompt/
  ├─ built-in skills                        ← workflowAgent/skills/content/
  ├─ read, build and browser tools          ← agentCore/baseTool/workflowBuilder/
  └─ createWorkflowToolAccessMiddleware        checks every tool call (toolAccess.ts)
  │
  ▼
createDeepAgent → agent.streamEvents           the agent starts calling tools
```

## 2. New workflow (empty canvas)

```text
get_editor_context                          ← workflowBuilder/contextTools.ts
  │  always first: only the read tools work before it
  ▼
ask_user → runAskUser                       ← workflowAgent/buildSteps/steps.ts
  │  only if a value is missing; waits for the answer (PendingInteractions)
  ▼
get_processor                               ← workflowBuilder/catalogTools.ts
  │  the fields of each node type, from workflowAgent/catalog/
  ▼
submit_plan → runSubmitPlan                 ← workflowAgent/buildSteps/steps.ts
  │  waits until the user approves the plan
  ▼
browser_session_start ... browser_session_end  (see 5)
  │  only for website steps; a swap node (RPC, no website) skips this
  ▼
validate_graph → runValidateGraph           ← workflowAgent/buildSteps/steps.ts
  ├─ loadValidationContext                  ← workflowAgent/service/validationContext.ts
  │    variables, RPC groups, wallets, Telegram settings
  └─ validateGraph                          ← workflowAgent/validator/validateGraph.ts
       ├─ workflowGraphSchema                  is the shape right? (graph/schema.ts)
       └─ runGraphRules                     ← workflowAgent/validator/rules/
            ├─ edgesRule                       first: are the lines right?
            ├─ varsRule, chainRule, ...        skipped when the lines are wrong
            └─ secretsRule, riskRule, ...      always
  │
  ├─ errors ──▶ back to the agent with hints; it fixes them and validates again
  │             (after 3 failed rounds it stops and explains)
  │
  └─ no errors ──▶ compileGraph             ← workflowAgent/graph/compile.ts
                     │  makes the real nodes and edges, returns a graphHash
                     ▼
                   propose_graph → runProposeGraph
                        accepts only the hash that passed validation
```

## 3. Edit (canvas with steps)

```text
get_editor_context → get_current_workflow   ← workflowBuilder/contextTools.ts
  │  returns the steps and a workflowHash
  ▼
browser_session_start ... browser_session_end  (see 5)
  │  only to add website steps; no approved plan needed
  ▼
validate_patch → runValidatePatch           ← workflowAgent/buildSteps/steps.ts
  ├─ hashWorkflow                              did the user change the canvas meanwhile?
  ├─ compilePatch                           ← workflowAgent/graph/patch.ts
  │    applies the add / update / remove / connect operations to a copy
  ├─ canvasToWorkflowGraph → runGraphRules     twice: before and after the edit
  └─ findUnconnectedNodes                      did the edit cut off a step?
  │
  ├─ new errors ──▶ back to the agent, same as above
  │                 (errors that were there before are only warnings)
  │
  └─ no new errors ──▶ propose_patch → runProposePatch
```

## 4. From the proposal to the canvas

```text
runProposeGraph / runProposePatch
  │  sendProposal → IPC message WORKFLOW_AGENT_PROPOSAL
  ▼
useWorkflowAgent                            ← hook/workflowAgent.ts
  │
  ▼
ProposalCard                                ← component/WorkflowAgent/ProposalCard/
  │  the user clicks accept; nothing changes on the canvas before that
  ▼
WorkflowAgentPanel onAccept                 ← component/Workflow/WorkflowAgentPanel/
  ├─ new workflow: layoutCreatedWorkflow    ← component/WorkflowAgent/applyProposal.ts
  └─ edit: placePatchedWorkflow             ← component/WorkflowAgent/applyProposal.ts
```

## 5. Recording website steps (only when the workflow uses a website)

```text
browser_session_start                       ← workflowBuilder/browserTools.ts
  │  BrowserSessionManager.start            ← workflowAgent/browser/browserSessionManager.ts
  ▼
browser_observe / browser_act / browser_goto / browser_wallet_popup
  │  saves the steps that worked            ← workflowAgent/browser/browserSession.ts
  ▼
browser_session_end → toRecordedNode        ← workflowAgent/browser/recordedNode.ts
     returns the steps as nodes; the agent adds them, then validates
```
