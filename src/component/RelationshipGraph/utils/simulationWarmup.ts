import { Graph } from "@cosmos.gl/graph";

export const DEFAULT_SIMULATION_DECAY = 5000;
const WARMUP_SIMULATION_DECAY = 400;
const MAX_WARMUP_STEPS = 600;
const MAX_WARMUP_MS = 1500;

export const runWarmupSimulation = async (graph: Graph): Promise<void> => {
  await graph.ready;
  graph.setConfigPartial({ simulationDecay: WARMUP_SIMULATION_DECAY });
  const warmupStartedAt = Date.now();
  for (let stepIndex = 0; stepIndex < MAX_WARMUP_STEPS; stepIndex += 1) {
    graph.step();
    if (graph.progress >= 0.999) {
      break;
    }
    if (Date.now() - warmupStartedAt > MAX_WARMUP_MS) {
      break;
    }
  }
  graph.setConfigPartial({ simulationDecay: DEFAULT_SIMULATION_DECAY });
};

export const restoreDefaultSimulationDecay = (graph: Graph | null) => {
  graph?.setConfigPartial({ simulationDecay: DEFAULT_SIMULATION_DECAY });
};
