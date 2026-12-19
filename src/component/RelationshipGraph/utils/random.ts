const SEED_RANGE = 1000000;

// stable pseudo-random value in [0, 1) derived from `text` + `salt`
export const hashUnit = (text: string, salt: number): number => {
  let seed = salt;
  for (let charIndex = 0; charIndex < text.length; charIndex += 1) {
    seed = (seed * 31 + text.charCodeAt(charIndex)) % SEED_RANGE;
  }
  const scrambled = Math.sin(seed) * 10000;
  return scrambled - Math.floor(scrambled);
};

// bell-curve value in about [-3, 3] derived from `text`: the sum of three even
// values clusters around the middle (central limit theorem)
export const hashGaussian = (text: string, salt: number): number => {
  const sum =
    hashUnit(text, salt) +
    hashUnit(text, salt + 100) +
    hashUnit(text, salt + 200);
  return (sum - 1.5) * 2;
};
