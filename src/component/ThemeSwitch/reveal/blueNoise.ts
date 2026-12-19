import { createRandom } from "./shared";

const BLUE_NOISE_SIZE = 64;
const KERNEL_SIGMA = 1.9;
const INITIAL_DENSITY = 0.1;
const MAX_CONVERGE_ITERATIONS = 4000;

let cachedBlueNoise: Float32Array | null = null;

const createKernel = (size: number) => {
  const kernel = new Float32Array(size * size);
  for (let offsetY = 0; offsetY < size; offsetY++) {
    const wrappedY = Math.min(offsetY, size - offsetY);
    for (let offsetX = 0; offsetX < size; offsetX++) {
      const wrappedX = Math.min(offsetX, size - offsetX);
      kernel[offsetY * size + offsetX] = Math.exp(
        -(wrappedX * wrappedX + wrappedY * wrappedY) /
          (2 * KERNEL_SIGMA * KERNEL_SIGMA),
      );
    }
  }
  return kernel;
};

const generateBlueNoise = (): Float32Array => {
  const size = BLUE_NOISE_SIZE;
  const cellCount = size * size;
  const kernel = createKernel(size);
  const energy = new Float32Array(cellCount);
  const isOn = new Uint8Array(cellCount);
  const ranks = new Int32Array(cellCount);
  const random = createRandom(0x5eed1234);

  const applyEnergy = (index: number, sign: number) => {
    const pointX = index % size;
    const pointY = Math.floor(index / size);
    for (let cellY = 0; cellY < size; cellY++) {
      const kernelRow = ((cellY - pointY + size) % size) * size;
      const energyRow = cellY * size;
      for (let cellX = 0; cellX < size; cellX++) {
        energy[energyRow + cellX] +=
          sign * kernel[kernelRow + ((cellX - pointX + size) % size)];
      }
    }
  };

  const findTightestCluster = () => {
    let bestIndex = -1;
    let bestEnergy = -Infinity;
    for (let index = 0; index < cellCount; index++) {
      if (isOn[index] && energy[index] > bestEnergy) {
        bestEnergy = energy[index];
        bestIndex = index;
      }
    }
    return bestIndex;
  };

  const findLargestVoid = () => {
    let bestIndex = -1;
    let bestEnergy = Infinity;
    for (let index = 0; index < cellCount; index++) {
      if (!isOn[index] && energy[index] < bestEnergy) {
        bestEnergy = energy[index];
        bestIndex = index;
      }
    }
    return bestIndex;
  };

  const initialCount = Math.floor(cellCount * INITIAL_DENSITY);
  let placedCount = 0;
  while (placedCount < initialCount) {
    const index = Math.floor(random() * cellCount);
    if (!isOn[index]) {
      isOn[index] = 1;
      applyEnergy(index, 1);
      placedCount++;
    }
  }

  for (let iteration = 0; iteration < MAX_CONVERGE_ITERATIONS; iteration++) {
    const clusterIndex = findTightestCluster();
    isOn[clusterIndex] = 0;
    applyEnergy(clusterIndex, -1);
    const voidIndex = findLargestVoid();
    isOn[voidIndex] = 1;
    applyEnergy(voidIndex, 1);
    if (voidIndex === clusterIndex) {
      break;
    }
  }

  const prototypePattern = isOn.slice();
  const prototypeEnergy = energy.slice();

  // phase 1: rank the initial points by removing tightest clusters
  for (let rank = initialCount - 1; rank >= 0; rank--) {
    const clusterIndex = findTightestCluster();
    isOn[clusterIndex] = 0;
    applyEnergy(clusterIndex, -1);
    ranks[clusterIndex] = rank;
  }

  // phase 2: fill the rest into the largest voids
  isOn.set(prototypePattern);
  energy.set(prototypeEnergy);
  for (let rank = initialCount; rank < cellCount; rank++) {
    const voidIndex = findLargestVoid();
    isOn[voidIndex] = 1;
    applyEnergy(voidIndex, 1);
    ranks[voidIndex] = rank;
  }

  const thresholds = new Float32Array(cellCount);
  for (let index = 0; index < cellCount; index++) {
    thresholds[index] = (ranks[index] + 0.5) / cellCount;
  }
  return thresholds;
};

const getBlueNoise = () => {
  if (!cachedBlueNoise) {
    cachedBlueNoise = generateBlueNoise();
  }
  return cachedBlueNoise;
};

const warmUpBlueNoise = () => {
  if (cachedBlueNoise) {
    return;
  }
  window.requestIdleCallback(() => {
    getBlueNoise();
  });
};

const sampleBlueNoise = (
  blueNoise: Float32Array,
  column: number,
  row: number,
) => {
  return blueNoise[
    (row & (BLUE_NOISE_SIZE - 1)) * BLUE_NOISE_SIZE +
      (column & (BLUE_NOISE_SIZE - 1))
  ];
};

export { getBlueNoise, warmUpBlueNoise, sampleBlueNoise };
