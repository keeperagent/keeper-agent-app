// ask_user and submit_plan contracts
import { z } from "zod";
import { PlanDecision } from "./pendingInteractions";

export const askUserInputSchema = z
  .object({
    questions: z.string().min(1).max(2000), // markdown
  })
  .strict();

export type AskUserInput = z.infer<typeof askUserInputSchema>;

// what the renderer sends back: the user's text from the chat box
export const askUserAnswerSchema = z.union([
  z.object({ cancelled: z.literal(true) }),
  z.object({ answer: z.string().min(1) }),
]);

export const planStepSchema = z
  .object({
    // one short line the user reads; notes for the agent stay out
    text: z.string().min(1).max(160),
    type: z.string().optional().describe("The processor type, when known."),
    method: z.enum(["direct", "website"]).optional(),
  })
  .strict();

export const submitPlanInputSchema = z
  .object({
    sections: z
      .array(
        z
          .object({
            title: z.string().min(1).max(100),
            steps: z.array(planStepSchema).min(1).max(30),
          })
          .strict(),
      )
      .min(1)
      .max(10),
    variables: z.array(z.string()).max(30).default([]),
    // a short plan is read before it is approved
    assumptions: z.array(z.string().max(200)).max(3).default([]),
    risks: z.array(z.string().max(200)).max(3).default([]),
    // websites the agent will open in the exploration browser
    allowedHosts: z.array(z.string().min(3).max(253)).max(10).default([]),
  })
  .strict();

export type SubmitPlanInput = z.infer<typeof submitPlanInputSchema>;

export const submitPlanAnswerSchema = z.union([
  z.object({ decision: z.literal(PlanDecision.BUILD) }),
  z.object({ decision: z.literal(PlanDecision.CANCEL) }),
  // the user wrote what to change and wants a new plan
  z.object({
    decision: z.literal(PlanDecision.EDIT),
    comment: z.string().optional(),
  }),
]);

export type SubmitPlanAnswer = z.infer<typeof submitPlanAnswerSchema>;
