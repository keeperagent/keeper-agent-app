type ISwapResult = [string | null, Error | null, ...any[]];

const toErrorMessage = (err: any): string => err?.message || String(err);

// Runs the same swap many times and tells what happened: [the hash of every good swap, error].
// The wallet queue sends them one by one, waiting for the results happens at the same time
export const runManySwaps = async (
  numberOfTransaction: number,
  runSwap: (index: number) => Promise<ISwapResult>,
  // the first one gives the permission that the others use
  isFirstAlone: boolean = false,
): Promise<[string[], Error | null]> => {
  const listResult: ISwapResult[] = [];
  const runSafely = (index: number): Promise<ISwapResult> =>
    runSwap(index).catch((err: any): ISwapResult => [null, err]);

  let firstIndex = 0;
  if (isFirstAlone && numberOfTransaction > 1) {
    firstIndex = 1;
    listResult.push(await runSafely(0));
  }
  const hasFirstError = listResult.some(([, err]) => err);
  if (!hasFirstError) {
    const listIndex = Array.from(
      { length: numberOfTransaction - firstIndex },
      (_item, index) => index + firstIndex,
    );
    listResult.push(...(await Promise.all(listIndex.map(runSafely))));
  }

  const listHash = listResult
    .filter(([, err]) => !err)
    .map(([hash]) => hash)
    .filter((hash): hash is string => Boolean(hash));
  const listError = listResult.map(([, err]) => err).filter(Boolean);
  if (listError.length === 0) {
    return [listHash, null];
  }

  const listMessage = [...new Set(listError.map(toErrorMessage))];
  const numberOfSuccess = listResult.length - listError.length;

  return [
    listHash,
    Error(
      `${numberOfSuccess} of ${numberOfTransaction} swaps done, others failed: ${listMessage.join("; ")}`,
    ),
  ];
};
