import { sleep } from "@/electron/service/util";
import { sendWithTimeout } from "@/electron/simulator/util";

const NODE_TIMEOUT = 10000;
const WAIT_BEFORE_RETRY = 1000;

// asks a node, and asks the next one when the first one fails
export const askNode = async <Provider, Result>(
  getNextProvider: () => [Provider | null, string | null, Error | null],
  sendRequest: (provider: Provider) => Promise<Result>,
  isRetry = false,
): Promise<Result> => {
  const [provider, , err] = getNextProvider();
  if (err || !provider) {
    throw err || new Error("Node endpoint is empty");
  }

  try {
    return await sendWithTimeout(sendRequest(provider), NODE_TIMEOUT);
  } catch (requestError) {
    if (isRetry) {
      throw requestError;
    }
    await sleep(WAIT_BEFORE_RETRY);
    return askNode(getNextProvider, sendRequest, true);
  }
};
