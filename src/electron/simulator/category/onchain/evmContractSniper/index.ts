import _ from "lodash";
import { ISnipeContractInput } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { runOutsideNode } from "@/electron/simulator/nodeContext";
import { RunResources } from "@/electron/simulator/workflow/runResources";
import { ContractSniper } from "./contractSniper";

class EVMContractSnipperManager {
  private mapSnipper: Map<string, ContractSniper> = new Map();

  constructor(private resources: RunResources) {}

  private getSnipperKey = (input: ISnipeContractInput): string => {
    return [
      input.contractAddress,
      input.eventAbi,
      _.sortBy(input.listNodeEndpoint).join("-"),
      input.fromBlock,
      input.toBlock,
      input.blockStep,
      input.confirmationBlock,
      input.maxEventAge,
      input.listVariable,
      input.profileMode,
    ].join("_");
  };

  // no await between the lookup and the set, so two threads cannot start two snipers
  getContractSniper = (input: ISnipeContractInput): ContractSniper => {
    this.resources.assertOpen();
    const snipperKey = this.getSnipperKey(input);
    let snipper = this.mapSnipper.get(snipperKey);
    if (!snipper) {
      logEveryWhere({
        message: `Creating contract sniper for event: ${input.eventAbi}`,
      });
      snipper = new ContractSniper(input);
      this.mapSnipper.set(snipperKey, snipper);
      this.resources.add(snipper.stop);
    }
    if (!snipper.isRunning && !snipper.isFinished) {
      runOutsideNode(snipper.start);
    }
    return snipper;
  };

  findContractSniper = (
    input: ISnipeContractInput,
  ): ContractSniper | undefined => {
    return this.mapSnipper.get(this.getSnipperKey(input));
  };

  clearOldestEvent = async (): Promise<void> => {
    for (const snipper of this.mapSnipper.values()) {
      await snipper.clearOldestEvent();
    }
  };
}

export { EVMContractSnipperManager };
