import { ChatRole } from "@/electron/chatGateway/types";
import {
  InteractionKind,
  type InteractionRequest,
  PlanDecision,
} from "./pendingInteractions";
import type { AskUserInput, SubmitPlanInput } from "./schemas";

export type InteractionMessage = { role: ChatRole; text: string };

const formatList = (title: string, items: string[]): string => {
  if (items.length === 0) {
    return "";
  }
  return [`**${title}**`, ...items.map((item) => `- ${item}`)].join("\n");
};

const formatPlan = (plan: SubmitPlanInput): string => {
  const sections = plan.sections.map((section, index) => {
    const steps = section.steps.map((step) => `    - ${step.text}`);
    return [`${index + 1}. **${section.title}**`, ...steps].join("\n");
  });

  return [
    "**Plan**",
    sections.join("\n"),
    formatList("Variables", plan.variables),
    formatList("Websites it will open", plan.allowedHosts),
    formatList("Assumptions", plan.assumptions),
    formatList("Risks", plan.risks),
  ]
    .filter(Boolean)
    .join("\n\n");
};

// empty when the user cancelled: nothing is kept
export const getInteractionMessages = (
  request: InteractionRequest,
  value: unknown,
): InteractionMessage[] => {
  const { cancelled, answer, decision, comment } = (value || {}) as {
    cancelled?: boolean;
    answer?: string;
    decision?: PlanDecision;
    comment?: string;
  };
  if (cancelled || decision === PlanDecision.CANCEL) {
    return [];
  }
  let cardText = "";
  if (request.kind === InteractionKind.ASK_USER) {
    cardText = (request.payload as AskUserInput).questions;
  } else {
    cardText = formatPlan(request.payload as SubmitPlanInput);
  }
  const messages: InteractionMessage[] = [
    { role: ChatRole.AI, text: cardText },
  ];
  const typedText = answer || comment;
  if (typedText) {
    messages.push({ role: ChatRole.HUMAN, text: typedText });
  }

  return messages;
};
