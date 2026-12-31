import { ISlot, SlotPool } from "@/electron/service/limit/slotPool";

// gives the place on the node away while @waitTask waits, then takes a place again
export type WaitWithoutNodeSlot = <T>(waitTask: () => Promise<T>) => Promise<T>;

/**
 * Limits how many threads run the same node at the same time ("Max concurrency" of the node).
 * Example: 10 threads, "Swap" has max concurrency 2
 *   2 threads swap, the other 8 wait in front of "Swap"
 *   one swap is done: the thread that waits longest goes next
 */
export class NodeSlots {
  private mapPool: Map<string, SlotPool> = new Map(); // by nodeId
  private mapRunningCount: Map<string, number> = new Map();
  private onChange: (nodeId: string, runningCount: number) => void;

  constructor(onChange: (nodeId: string, runningCount: number) => void) {
    this.onChange = onChange;
  }

  /**
   * Runs @task when the node has a free place. Throws when @signal is aborted while it waits.
   * The task can give its place to another thread for a while with waitWithoutNodeSlot().
   * Example: it waits for a browser, and another thread on this node already has one
   */
  run = async <T>(
    nodeId: string,
    maxConcurrency: number,
    signal: AbortSignal,
    task: (waitWithoutNodeSlot: WaitWithoutNodeSlot) => Promise<T>,
  ): Promise<T> => {
    const pool = this.getPool(nodeId, maxConcurrency);
    let slot: ISlot | null = await this.takeSlot(pool, nodeId, signal);

    const leave = () => {
      if (slot) {
        slot.release();
        slot = null;
        this.changeCount(nodeId, -1);
      }
    };
    const waitWithoutNodeSlot = async <R>(
      waitTask: () => Promise<R>,
    ): Promise<R> => {
      leave();
      try {
        return await waitTask();
      } finally {
        // stopped: go on without a place. An error here would lose the result of waitTask, like a browser slot
        slot = await this.takeSlot(pool, nodeId, signal).catch(() => null);
      }
    };

    try {
      return await task(waitWithoutNodeSlot);
    } finally {
      leave();
    }
  };

  private takeSlot = async (
    pool: SlotPool,
    nodeId: string,
    signal: AbortSignal,
  ): Promise<ISlot> => {
    const slot = await pool.acquire({ ownerId: nodeId, signal }); // one owner: first in, first out
    this.changeCount(nodeId, 1);
    return slot;
  };

  private changeCount = (nodeId: string, change: number) => {
    const runningCount = (this.mapRunningCount.get(nodeId) || 0) + change;
    this.mapRunningCount.set(nodeId, runningCount);
    this.onChange(nodeId, runningCount);
  };

  private getPool = (nodeId: string, maxConcurrency: number): SlotPool => {
    const existingPool = this.mapPool.get(nodeId);
    if (existingPool) {
      return existingPool;
    }
    const pool = new SlotPool(() => maxConcurrency);
    this.mapPool.set(nodeId, pool);
    return pool;
  };
}
