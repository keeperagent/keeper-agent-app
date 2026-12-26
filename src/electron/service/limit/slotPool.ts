// A slot is a permission to use something limited. When all are taken, the next one waits
export type ISlot = {
  release: () => void; // can be called more than once
  isReleased: () => boolean;
};

type IAcquireInput = {
  ownerId: string; // owners take turns, so a big one does not block a small one
  isFirst?: boolean; // goes to the front of the queue
  isForced?: boolean; // the user asked for it by hand: it counts, but never waits
  signal?: AbortSignal; // stops the waiting
};

type IWaiter = {
  ownerId: string;
  isFirst: boolean;
  giveSlot: () => void;
};

export class SlotPool {
  private usedCount = 0;
  private listWaiter: IWaiter[] = [];
  private mapLastTurn: Map<string, number> = new Map(); // ownerId -> when it got its last slot
  private turnCount = 0;
  private listListener: (() => void)[] = [];
  private getLimit: () => number;

  constructor(getLimit: () => number) {
    this.getLimit = getLimit;
  }

  onChange = (listener: () => void) => {
    this.listListener.push(listener);
  };

  // throws the reason of the abort when @signal is aborted
  acquire = async (input: IAcquireInput): Promise<ISlot> => {
    const { ownerId, isFirst, isForced, signal } = input;
    signal?.throwIfAborted();
    if (isForced) {
      const slot = this.createSlot(ownerId);
      this.notify();
      return slot;
    }

    return new Promise<ISlot>((resolve, reject) => {
      const onAbort = () => {
        this.listWaiter = this.listWaiter.filter((item) => item !== waiter);
        this.notify();
        reject(signal?.reason);
      };

      const waiter: IWaiter = {
        ownerId,
        isFirst: Boolean(isFirst),
        giveSlot: () => {
          signal?.removeEventListener("abort", onAbort);
          resolve(this.createSlot(ownerId));
        },
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      this.listWaiter.push(waiter);
      this.refresh();
    });
  };

  // gives free slots to the ones that wait. Call it when the limit changed
  refresh = () => {
    while (this.listWaiter.length > 0 && this.usedCount < this.getLimit()) {
      const waiter = this.getNextWaiter();
      this.listWaiter = this.listWaiter.filter((item) => item !== waiter);
      waiter.giveSlot();
    }
    this.notify();
  };

  isFree = (reservedCount = 0): boolean => {
    return (
      this.listWaiter.length === 0 &&
      this.usedCount + reservedCount < this.getLimit()
    );
  };

  getUsedCount = (): number => this.usedCount;

  countWaiting = (ownerId?: string): number => {
    return this.listWaiter.filter(
      (waiter) => ownerId === undefined || waiter.ownerId === ownerId,
    ).length;
  };

  // call it when the owner has ended. It only removes its turn, the slots are released separately
  removeOwner = (ownerId: string) => {
    this.mapLastTurn.delete(ownerId);
  };

  private createSlot = (ownerId: string): ISlot => {
    this.usedCount += 1;
    this.turnCount += 1;
    this.mapLastTurn.set(ownerId, this.turnCount);
    let isReleased = false;
    return {
      release: () => {
        if (isReleased) {
          return;
        }
        isReleased = true;
        this.usedCount -= 1;
        this.refresh();
      },
      isReleased: () => isReleased,
    };
  };

  // the owner that got its last slot the longest time ago. Equal: first in, first out
  private getNextWaiter = (): IWaiter => {
    const getTurn = (waiter: IWaiter) =>
      this.mapLastTurn.get(waiter.ownerId) || 0;

    return this.listWaiter.reduce((best, waiter) => {
      if (waiter.isFirst !== best.isFirst) {
        return waiter.isFirst ? waiter : best;
      }
      return getTurn(waiter) < getTurn(best) ? waiter : best;
    });
  };

  private notify = () => {
    this.listListener.forEach((listener) => listener());
  };
}
