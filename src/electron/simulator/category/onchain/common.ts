import { IStructuredLogPayload, ISwapEVMInput } from "@/electron/type";

export interface ISwapOnEVM {
  swapLikeBuyBot(
    input: ISwapEVMInput,
    privateKey: string,
    numberOfTransaction: number,
    timeout: number,
    logInfo: IStructuredLogPayload,
  ): Promise<[string[], Error | null]>; // every hash, also when some swaps failed
  swapNormal(
    input: ISwapEVMInput,
    privateKey: string,
    timeout: number,
    logInfo: IStructuredLogPayload,
  ): Promise<[string | null, Error | null, string | null]>;
}
