import SwapSolana, { ISwapSolanaProps } from "../SwapSolana";

const SwapDflow = (props: ISwapSolanaProps) => (
  <SwapSolana
    {...props}
    providerName="DFlow"
    defaultVariable="TX_HASH_SWAP_DFLOW"
  />
);

export default SwapDflow;
