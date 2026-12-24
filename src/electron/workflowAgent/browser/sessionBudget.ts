const EXPLORATION_LIMITS = {
  maxSteps: 60,
  maxAttemptsPerIntent: 3,
  maxDurationMs: 15 * 60 * 1000,
};

export type BudgetCheck = { ok: true } | { ok: false; message: string };

const normalizeIntent = (intent: string): string =>
  intent.trim().toLowerCase().replace(/\s+/g, " ");

export class ExplorationBudget {
  private steps = 0;
  private attemptsByIntent = new Map<string, number>();
  private startedAt = Date.now();

  get stepCount(): number {
    return this.steps;
  }

  // the time limit applies to every call
  checkTime = (): BudgetCheck => {
    if (Date.now() - this.startedAt > EXPLORATION_LIMITS.maxDurationMs) {
      return {
        ok: false,
        message:
          "Exploration time is over (15 min). End the session with what was recorded.",
      };
    }
    return { ok: true };
  };

  // before an action: counts the step and the attempt for this intent
  beginAction = (intent: string): BudgetCheck => {
    if (this.steps >= EXPLORATION_LIMITS.maxSteps) {
      return {
        ok: false,
        message: `Step limit (${EXPLORATION_LIMITS.maxSteps}) reached. End the session.`,
      };
    }
    const key = normalizeIntent(intent);
    const attempts = this.attemptsByIntent.get(key) || 0;
    if (attempts >= EXPLORATION_LIMITS.maxAttemptsPerIntent) {
      return {
        ok: false,
        message: `Tried "${intent}" ${attempts} times. Ask the user to pick the element (browser_pick_element) or skip it.`,
      };
    }
    this.attemptsByIntent.set(key, attempts + 1);
    this.steps += 1;
    return { ok: true };
  };

  // a success resets the attempts for that intent
  actionSucceeded = (intent: string): void => {
    this.attemptsByIntent.delete(normalizeIntent(intent));
  };
}
