import SwapSolana, { ISwapSolanaProps } from "../SwapSolana";

const SwapJupiter = (props: ISwapSolanaProps) => (
  <SwapSolana
    {...props}
    providerName="Jupiter"
    defaultVariable="TX_HASH_SWAP_JUPITER"
  />
);

export default SwapJupiter;
