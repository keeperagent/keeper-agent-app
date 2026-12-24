const SESSION_LIMITS = {
  maxSteps: 60,
  maxAttemptsPerIntent: 3,
  maxDurationMs: 15 * 60 * 1000,
};

export type BudgetCheck = { ok: true } | { ok: false; message: string };

const normalizeIntent = (intent: string): string =>
  intent.trim().toLowerCase().replace(/\s+/g, " ");

export class SessionBudget {
  private steps = 0;
  private attemptsByIntent = new Map<string, number>();
  private startedAt = Date.now();

  get stepCount(): number {
    return this.steps;
  }

  // the time limit applies to every call
  checkTime = (): BudgetCheck => {
    if (Date.now() - this.startedAt > SESSION_LIMITS.maxDurationMs) {
      return {
        ok: false,
        message:
          "Recording time is over (15 min). End the session with what was recorded.",
      };
    }
    return { ok: true };
  };

  // before an action: counts the step and the attempt for this intent
  beginAction = (intent: string): BudgetCheck => {
    if (this.steps >= SESSION_LIMITS.maxSteps) {
      return {
        ok: false,
        message: `Step limit (${SESSION_LIMITS.maxSteps}) reached. End the session.`,
      };
    }
    const key = normalizeIntent(intent);
    const attempts = this.attemptsByIntent.get(key) || 0;
    if (attempts >= SESSION_LIMITS.maxAttemptsPerIntent) {
      return {
        ok: false,
        message: `Tried "${intent}" ${attempts} times. Skip this step and tell the user to add it by hand.`,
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
