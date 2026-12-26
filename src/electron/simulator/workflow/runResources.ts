import { logEveryWhere } from "@/electron/service/util";

type ICloseResource = () => void | Promise<void>;

// What one run started and must stop when it ends: snipers and price checks.
// Browsers are not here, ThreadManager owns them
export class RunResources {
  private listClose: ICloseResource[] = [];
  private isClosed = false;

  // call it before a resource is started
  assertOpen = () => {
    if (this.isClosed) {
      throw new Error("Workflow was stopped");
    }
  };

  add = (close: ICloseResource) => {
    this.assertOpen();
    this.listClose.push(close);
  };

  closeAll = async (): Promise<void> => {
    this.isClosed = true;
    const listClose = this.listClose;
    this.listClose = [];
    for (const close of listClose) {
      try {
        await close();
      } catch (err: any) {
        logEveryWhere({
          message: `RunResources.closeAll() error: ${err?.message}`,
        });
      }
    }
  };
}
