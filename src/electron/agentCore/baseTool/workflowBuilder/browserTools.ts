import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { TOOL_KEYS, WALLET_VARIABLE } from "@/electron/constant";
import { type BrowserEvent, BrowserEventType } from "@/electron/type";
import { safeStringify } from "@/electron/agentCore/utils";
import { RecordedActionKind } from "@/electron/workflowAgent/browser/recordedNode";
import { PopupKind } from "@/electron/workflowAgent/browser/walletPopupRules";
import { WalletName } from "@/electron/workflowAgent/catalog/types";
import type { WorkflowBuildState } from "@/electron/workflowAgent/buildSteps/buildState";
import { detectSecret } from "@/electron/workflowAgent/validator/rules/secretsRule";
import type { ExplorationSessionManager } from "@/electron/workflowAgent/exploration/sessionManager";

export type BrowserToolsRuntime = {
  state: WorkflowBuildState;
  manager: ExplorationSessionManager;
  requestText: string;
  sendBrowserEvent?: (event: BrowserEvent) => void;
  signal?: AbortSignal;
};

const IMPORT_NODE = {
  [WalletName.METAMASK]: "IMPORT_METAMASK_WALLET",
  [WalletName.RABBY]: "IMPORT_RABBY_WALLET",
  [WalletName.PHANTOM]: "IMPORT_PHANTOM_WALLET",
  [WalletName.MARTIAN]: "IMPORT_MARTIAN_WALLET",
};

const VARIABLE_NAME = /^[A-Z][A-Z0-9_]*$/;
const BLOCKED_VARIABLES = new Set<string>([
  WALLET_VARIABLE.WALLET_PHRASE,
  WALLET_VARIABLE.WALLET_PRIVATE_KEY,
]);

export const checkSessionVariables = (
  variables: Record<string, string>,
): string | null => {
  for (const [name, value] of Object.entries(variables)) {
    if (!VARIABLE_NAME.test(name)) {
      return `Variable ${name}: use UPPER_SNAKE_CASE.`;
    }
    if (
      BLOCKED_VARIABLES.has(name) ||
      /PASSWORD|PRIVATE|SEED|MNEMONIC/i.test(name)
    ) {
      return `${name} is a secret: secrets are never typed during exploration.`;
    }
    if (
      detectSecret(String(value), { allowHexId: false, isNodeValue: false })
    ) {
      return `The value of ${name} looks like a secret.`;
    }
  }
  return null;
};

const startSchema = z.object({
  url: z
    .string()
    .describe(
      "https URL from the user's request or the hosts approved in the plan.",
    ),
  section: z
    .string()
    .describe("Section id of the graph the recorded nodes belong to."),
  variables: z
    .record(z.string())
    .optional()
    .describe(
      "Values from the request typed in the page, e.g. {AMOUNT: '0.01', TO_TOKEN: 'USDC'}. They become {{NAME}} in nodes.",
    ),
  wallet: z
    .nativeEnum(WalletName)
    .optional()
    .describe(
      "The wallet the dApp uses. Its popups are then handled by browser_wallet_popup.",
    ),
});
const observeSchema = z.object({
  intent: z
    .string()
    .describe("What you are about to do, in English, e.g. 'click Review'."),
});
const actSchema = z.object({
  ref: z.string().describe("A ref from the latest browser_observe."),
  action: z.enum(["click", "type"]),
  intent: z
    .string()
    .describe(
      "Short step description in English, whatever the user's language (the session's checks read it); also used as the node name when the element has none.",
    ),
  value: z.string().optional().describe("Text to type."),
  valueIsVariable: z
    .string()
    .optional()
    .describe(
      "Name of a session variable to type instead of value: the node gets {{NAME}}.",
    ),
  enabledName: z
    .string()
    .optional()
    .describe(
      "Optional, for a click on a button that is disabled now (e.g. shows 'Insufficient SOL'): its text when enabled, e.g. 'Swap'. Read from the intent when left out.",
    ),
});
const gotoSchema = z.object({ url: z.string() });
const pickSchema = z.object({
  hint: z
    .string()
    .describe(
      "What the user should click, in the user's language, e.g. 'the settings icon'.",
    ),
});

export const createBrowserTools = (runtime: BrowserToolsRuntime) => {
  const { state, manager } = runtime;
  const currentSession = () =>
    state.browserSessionId ? manager.get(state.browserSessionId) : undefined;
  const noSession = () =>
    safeStringify({ error: "No browser session is open." });

  const start = new DynamicStructuredTool({
    name: TOOL_KEYS.BROWSER_SESSION_START,
    description:
      "Open the exploration browser at a URL to record website steps (only when the plan has website steps and no direct node fits). " +
      "Then loop: browser_observe → browser_act, one element at a time; finish with browser_session_end. Never signs anything.",
    schema: startSchema as any,
    func: async (input: z.infer<typeof startSchema>) => {
      const variables = input.variables || {};
      const variableProblem = checkSessionVariables(variables);
      if (variableProblem) {
        return safeStringify({ error: variableProblem });
      }
      const result = await manager.start({
        url: input.url,
        promptText: runtime.requestText,
        allowedHosts: state.allowedHosts,
        variableValues: variables,
        section: input.section,
        wallet: input.wallet,
      });
      if ("error" in result) {
        return safeStringify(result);
      }

      state.browserSessionId = result.sessionId;
      runtime.sendBrowserEvent?.({
        type: BrowserEventType.SESSION_STARTED,
        url: result.url,
      });
      let walletNote: string | null = null;
      let testWalletNote: string | null = null;
      if (input.wallet) {
        walletNote = `The workflow must set up the wallet itself: put ${IMPORT_NODE[input.wallet]} before the first website step (it imports on a new profile and unlocks a saved one; no UNLOCK node).`;
        testWalletNote =
          "A test wallet with 0 balance is ready. Connect it first, before any other step. " +
          "Buttons that need funds stay disabled: that is expected. Click one once to record it, never retry. " +
          "Never put this wallet's address in a node.";
      }

      return safeStringify({
        sessionId: result.sessionId,
        url: result.url,
        wallet: input.wallet || null,
        walletNote,
        testWalletNote,
        instruction: "Call browser_observe with your first intent.",
      });
    },
  });

  const observe = new DynamicStructuredTool({
    name: TOOL_KEYS.BROWSER_OBSERVE,
    description:
      "The current page as a pruned accessibility snapshot with refs. Only refs from the latest snapshot can be acted on.",
    schema: observeSchema as any,
    func: async ({ intent }: z.infer<typeof observeSchema>) => {
      const session = currentSession();
      if (!session) {
        return noSession();
      }
      const view = await session.observe(intent);
      if (view?.url) {
        runtime.sendBrowserEvent?.({
          type: BrowserEventType.OBSERVE,
          url: view.url,
        });
      }

      return safeStringify(view);
    },
  });

  const act = new DynamicStructuredTool({
    name: TOOL_KEYS.BROWSER_ACT,
    description:
      "Click or type on one element by its ref, and record it as a workflow step. If it fails, follow the message in the result. " +
      "Key presses and native dropdowns cannot be recorded: click a button or a list item instead, or tell the user.",
    schema: actSchema as any,
    func: async (input: z.infer<typeof actSchema>) => {
      const session = currentSession();
      if (!session) {
        return noSession();
      }

      let result;
      try {
        result = await session.act(input);
      } catch (err: any) {
        // a browser error is a failed step the agent can react to, never the
        // end of the whole build
        const message = String(err?.message || err).split("\n")[0];
        result = {
          ok: false,
          selector: null,
          effect: {
            urlChanged: false,
            newTab: false,
            message: `${message}. Call browser_observe and try another way.`,
          },
          node: null,
        };
      }

      runtime.sendBrowserEvent?.({
        type: BrowserEventType.STEP,
        intent: input.intent,
        ok: result.ok,
        message: result.effect.message,
        skipped: result.skipped,
      });
      return safeStringify(result);
    },
  });

  const goto = new DynamicStructuredTool({
    name: TOOL_KEYS.BROWSER_GOTO,
    description:
      "Open another URL in the exploration browser (same URL policy as session start).",
    schema: gotoSchema as any,
    func: async ({ url }: z.infer<typeof gotoSchema>) => {
      const session = currentSession();
      if (!session) {
        return noSession();
      }
      const result = await session.goto(url);
      return safeStringify(result);
    },
  });

  const pick = new DynamicStructuredTool({
    name: TOOL_KEYS.BROWSER_PICK_ELEMENT,
    description:
      "Ask the user to click the element in the browser window. Last resort, when no other element or way works. Waits up to 3 minutes.",
    schema: pickSchema as any,
    func: async ({ hint }: z.infer<typeof pickSchema>) => {
      const session = currentSession();
      if (!session) {
        return noSession();
      }

      runtime.sendBrowserEvent?.({ type: BrowserEventType.PICK, hint });
      const result = await session.pickElement(hint, runtime.signal);
      runtime.sendBrowserEvent?.({
        type: BrowserEventType.STEP,
        intent: hint,
        ok: result.ok,
        message: result.effect.message,
      });
      return safeStringify(result);
    },
  });

  const end = new DynamicStructuredTool({
    name: TOOL_KEYS.BROWSER_SESSION_END,
    description:
      "Close the exploration browser. Returns the recorded nodes (with optional steps already inferred): put them into your graph " +
      "unchanged, in this order, connected by success edges; you may rename them.",
    schema: z.object({}) as any,
    func: async () => {
      const sessionId = state.browserSessionId;
      if (!sessionId) {
        return noSession();
      }

      const session = await manager.end(sessionId);
      state.browserSessionId = undefined;
      runtime.sendBrowserEvent?.({ type: BrowserEventType.SESSION_ENDED });

      return safeStringify({
        nodes: session?.recordedNodes() || [],
        steps: session?.budget.stepCount || 0,
        instruction: "Add these nodes to the graph, then validate.",
      });
    },
  });

  const walletPopup = new DynamicStructuredTool({
    name: TOOL_KEYS.BROWSER_WALLET_POPUP,
    description:
      "Handle the wallet popup that browser_act reported. Rules, not you, decide: connect and network are accepted; " +
      "approve, confirm and sign are rejected now and recorded as the wallet node that runs later. You only get its kind.",
    schema: z.object({}) as any,
    func: async () => {
      const session = currentSession();
      if (!session) {
        return noSession();
      }

      const outcome = await session.handleWalletPopup();
      if ("error" in outcome) {
        return safeStringify(outcome);
      }
      runtime.sendBrowserEvent?.({
        type: BrowserEventType.STEP,
        intent: outcome.classification.summary,
        ok: outcome.handled !== "left-open",
      });
      let instruction = "Continue with browser_observe.";
      if (outcome.classification.kind === PopupKind.UNLOCK) {
        instruction =
          "The test wallet is locked and cannot be unlocked. End the session, build what was recorded and tell the user.";
      } else if (outcome.classification.kind === PopupKind.UNKNOWN) {
        instruction =
          "This popup is not known, so it was not accepted and no wallet node was recorded. End the session, build what was recorded and tell the user which wallet step to add by hand and after which node.";
      } else if (!outcome.classification.shouldAccept) {
        instruction =
          "Not signed. Continue only with steps that do not need this transaction, or end the session.";
      }

      return safeStringify({
        wallet: outcome.classification.wallet,
        kind: outcome.classification.kind,
        summary: outcome.classification.summary,
        handled: outcome.handled,
        recordedNode:
          outcome.action?.kind === RecordedActionKind.WALLET
            ? outcome.action.nodeType
            : null,
        instruction,
      });
    },
  });

  return [start, observe, act, goto, pick, walletPopup, end];
};

export const closeBrowserSession = async (
  runtime: BrowserToolsRuntime,
): Promise<void> => {
  if (runtime.state.browserSessionId) {
    await runtime.manager.end(runtime.state.browserSessionId);
    runtime.state.browserSessionId = undefined;
  }
};
