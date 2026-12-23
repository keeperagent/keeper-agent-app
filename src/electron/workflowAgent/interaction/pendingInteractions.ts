// Questions the agent asks the user mid-turn (ask_user, submit_plan)

export enum InteractionKind {
  ASK_USER = "ASK_USER",
  SUBMIT_PLAN = "SUBMIT_PLAN",
}

// what the user chose on the plan card
export enum PlanDecision {
  BUILD = "BUILD",
  EDIT = "EDIT",
  CANCEL = "CANCEL",
}

export type InteractionRequest = {
  id: string;
  kind: InteractionKind;
  payload: unknown;
};

export class InteractionCancelledError extends Error {
  constructor(reason = "The user cancelled.") {
    super(reason);
    this.name = "InteractionCancelledError";
  }
}

type PendingEntry = {
  kind: InteractionKind;
  resolve: (answer: unknown) => void;
  reject: (error: Error) => void;
};

export class PendingInteractions {
  private pendingById = new Map<string, PendingEntry>();
  private counter = 0;

  constructor(
    // shows the request in the editor
    private readonly send: (request: InteractionRequest) => void,
  ) {}

  // resolves with the user's answer; rejects with InteractionCancelledError on cancel or abort
  request = (
    kind: InteractionKind,
    payload: unknown,
    signal?: AbortSignal,
  ): Promise<unknown> => {
    if (signal?.aborted) {
      return Promise.reject(new InteractionCancelledError());
    }
    this.counter += 1;
    const id = `interaction-${Date.now()}-${this.counter}`;

    return new Promise((resolve, reject) => {
      const onAbort = () => {
        if (this.pendingById.delete(id)) {
          reject(new InteractionCancelledError());
        }
      };

      this.pendingById.set(id, {
        kind,
        resolve: (answer) => {
          signal?.removeEventListener("abort", onAbort);
          resolve(answer);
        },
        reject: (error) => {
          signal?.removeEventListener("abort", onAbort);
          reject(error);
        },
      });
      signal?.addEventListener("abort", onAbort, { once: true });
      this.send({ id, kind, payload });
    });
  };

  // the renderer answered; false when the id is unknown (already answered or cancelled)
  answer = (id: string, answer: unknown): boolean => {
    const entry = this.pendingById.get(id);
    if (!entry) {
      return false;
    }
    this.pendingById.delete(id);
    entry.resolve(answer);
    return true;
  };

  cancelAll = (reason?: string): void => {
    const entries = [...this.pendingById.values()];
    this.pendingById.clear();
    entries.forEach((entry) =>
      entry.reject(new InteractionCancelledError(reason)),
    );
  };

  get size(): number {
    return this.pendingById.size;
  }
}
