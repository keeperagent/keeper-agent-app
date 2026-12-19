type INoise2D = (x: number, y: number) => number;

const smoothStep = (value: number) => {
  return value * value * (3 - 2 * value);
};

// seeded 2D value noise in [-1, 1]
const createValueNoise = (random: () => number): INoise2D => {
  const values = new Float32Array(256);
  const permutation = new Uint8Array(512);
  const order: number[] = [];

  for (let index = 0; index < 256; index++) {
    values[index] = random() * 2 - 1;
    order.push(index);
  }
  for (let index = 255; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    const temporary = order[index];
    order[index] = order[swapIndex];
    order[swapIndex] = temporary;
  }
  for (let index = 0; index < 512; index++) {
    permutation[index] = order[index & 255];
  }

  const lattice = (latticeX: number, latticeY: number) => {
    return values[permutation[permutation[latticeX & 255] + (latticeY & 255)]];
  };

  return (x, y) => {
    const floorX = Math.floor(x);
    const floorY = Math.floor(y);
    const fractionX = smoothStep(x - floorX);
    const fractionY = smoothStep(y - floorY);

    const topLeft = lattice(floorX, floorY);
    const topRight = lattice(floorX + 1, floorY);
    const bottomLeft = lattice(floorX, floorY + 1);
    const bottomRight = lattice(floorX + 1, floorY + 1);

    const top = topLeft + (topRight - topLeft) * fractionX;
    const bottom = bottomLeft + (bottomRight - bottomLeft) * fractionX;
    return top + (bottom - top) * fractionY;
  };
};

const createFbm = (noise: INoise2D, octaves: number): INoise2D => {
  return (x, y) => {
    let total = 0;
    let amplitude = 0.5;
    let frequency = 1;
    let normalizer = 0;
    for (let octave = 0; octave < octaves; octave++) {
      total += noise(x * frequency, y * frequency) * amplitude;
      normalizer += amplitude;
      amplitude *= 0.5;
      frequency *= 2.03;
    }
    return total / normalizer;
  };
};

export type { INoise2D };
export { createValueNoise, createFbm };
