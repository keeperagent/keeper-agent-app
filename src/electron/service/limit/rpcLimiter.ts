export type IRpcLimit = {
  endpoint: string;
  requestsPerSecond: number;
};

export class EndpointQueue {
  private listUrgent: (() => void)[] = [];
  private listNormal: (() => void)[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private nextTurnAt = 0;
  requestsPerSecond = Infinity;

  take = (isUrgent: boolean): Promise<void> => {
    return new Promise((resolve) => {
      const queue = isUrgent ? this.listUrgent : this.listNormal;
      queue.push(resolve);
      this.startNext();
    });
  };

  private startNext = () => {
    if (this.timer) {
      return;
    }

    while (this.listUrgent.length + this.listNormal.length > 0) {
      const waitMs = this.nextTurnAt - Date.now();
      if (waitMs > 0) {
        this.timer = setTimeout(() => {
          this.timer = null;
          this.startNext();
        }, waitMs);
        return;
      }

      this.nextTurnAt = Date.now() + 1000 / this.requestsPerSecond;
      const start = this.listUrgent.shift() || this.listNormal.shift();
      start?.();
    }
  };
}

class RpcLimiter {
  private mapQueue: Map<string, EndpointQueue> = new Map();

  private getKey = (endpoint: string): string => endpoint.trim().toLowerCase();

  // replaces all limits. An endpoint in two groups gets the lower one
  setLimits = (listLimit: IRpcLimit[]) => {
    this.mapQueue.forEach((queue) => {
      queue.requestsPerSecond = Infinity;
    });
    listLimit.forEach(({ endpoint, requestsPerSecond }) => {
      const key = this.getKey(endpoint);
      const queue = this.mapQueue.get(key) || new EndpointQueue();
      queue.requestsPerSecond = Math.min(
        queue.requestsPerSecond,
        requestsPerSecond,
      );
      this.mapQueue.set(key, queue);
    });
  };

  // call it before each request. @isUrgent: sending a transaction does not wait behind reads
  waitForTurn = async (endpoint: string, isUrgent = false): Promise<void> => {
    await this.mapQueue.get(this.getKey(endpoint))?.take(isUrgent);
  };
}

export const rpcLimiter = new RpcLimiter();
