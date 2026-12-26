import {
  MESSAGE_CONDITION_RETURN_FALSE,
  MESSAGE_LOOP_DONE,
  MESSAGE_TURN_OFF_PROFILE,
} from "@/electron/simulator/constant";

export enum NodeOutcome {
  SUCCESS = "SUCCESS",
  FAILED = "FAILED",
  CONDITION_FALSE = "CONDITION_FALSE",
  LOOP_DONE = "LOOP_DONE",
  PROFILE_SKIPPED = "PROFILE_SKIPPED",
}

export type NodeResult = {
  outcome: NodeOutcome;
  error?: Error;
};

const OUTCOME_BY_MESSAGE: { [message: string]: NodeOutcome } = {
  [MESSAGE_LOOP_DONE]: NodeOutcome.LOOP_DONE,
  [MESSAGE_CONDITION_RETURN_FALSE]: NodeOutcome.CONDITION_FALSE,
  [MESSAGE_TURN_OFF_PROFILE]: NodeOutcome.PROFILE_SKIPPED,
};

// Handlers still report "loop done", "condition is false" and "skip this profile" as errors.
// This is the only place that reads those texts
export const toNodeResult = (error: Error | null): NodeResult => {
  if (!error) {
    return { outcome: NodeOutcome.SUCCESS };
  }

  return {
    outcome: OUTCOME_BY_MESSAGE[error.message] || NodeOutcome.FAILED,
    error,
  };
};
