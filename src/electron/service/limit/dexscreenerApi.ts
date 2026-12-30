import axios, { AxiosProxyConfig } from "axios";
import { EndpointQueue } from "./rpcLimiter";

const DEXSCREENER_URL = "https://api.dexscreener.com/token-pairs/v1";
const REQUESTS_PER_SECOND = 4;

const queue = new EndpointQueue();
queue.requestsPerSecond = REQUESTS_PER_SECOND;

// requests that wait or run now
const mapRunning = new Map<string, Promise<any[]>>();

const sendRequest = async (
  url: string,
  timeout: number,
  proxy?: AxiosProxyConfig,
): Promise<any[]> => {
  const response = await axios.get(url, { timeout, proxy });
  return Array.isArray(response?.data) ? response.data : [];
};

const sendInTurn = async (url: string, timeout: number): Promise<any[]> => {
  await queue.take(false);
  return sendRequest(url, timeout);
};

export const getListDexscreenerPool = async (
  chainName: string,
  tokenAddress: string,
  timeout: number, // ms, the time in the queue is not counted
  proxy?: AxiosProxyConfig,
): Promise<any[]> => {
  const url = `${DEXSCREENER_URL}/${chainName}/${tokenAddress}`;
  if (proxy) {
    return sendRequest(url, timeout, proxy);
  }

  let running = mapRunning.get(url);
  if (!running) {
    running = sendInTurn(url, timeout).finally(() => mapRunning.delete(url));
    mapRunning.set(url, running);
  }
  const listPool = await running;
  return [...listPool];
};
