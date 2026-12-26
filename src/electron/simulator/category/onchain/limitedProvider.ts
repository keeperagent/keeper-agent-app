import { ethers } from "ethers";
import { Connection } from "@solana/web3.js";
import { SuiClient } from "@mysten/sui/client";
import {
  Aptos,
  AptosConfig,
  ClientRequest,
  ClientResponse,
  Network,
} from "@aptos-labs/ts-sdk";
import { rpcLimiter } from "@/electron/service/limit/rpcLimiter";

class LimitedEvmProvider extends ethers.providers.StaticJsonRpcProvider {
  async send(method: string, params: any[]): Promise<any> {
    const isUrgent = method === "eth_sendRawTransaction";
    await rpcLimiter.waitForTurn(this.connection.url, isUrgent);
    return super.send(method, params);
  }
}

export const createEvmProvider = (
  endpoint: string,
): ethers.providers.JsonRpcProvider => new LimitedEvmProvider(endpoint);

export const createSolanaProvider = (endpoint: string): Connection => {
  return new Connection(endpoint, {
    fetchMiddleware: (info, init, fetch) => {
      const isUrgent = String(init?.body).includes('"sendTransaction"');
      rpcLimiter.waitForTurn(endpoint, isUrgent).then(() => fetch(info, init));
    },
  });
};

type ISuiTransport = {
  request: (input: { method: string; params: unknown[] }) => Promise<unknown>;
};

export const limitSuiClient = (client: object, endpoint: string) => {
  const { transport } = client as { transport: ISuiTransport };
  const request = transport.request.bind(transport);

  transport.request = async (input) => {
    const isUrgent = input.method === "sui_executeTransactionBlock";
    await rpcLimiter.waitForTurn(endpoint, isUrgent);
    return request(input);
  };
};

export const createSuiProvider = (endpoint: string): SuiClient => {
  const client = new SuiClient({ url: endpoint });
  limitSuiClient(client, endpoint);
  return client;
};

export const createAptosProvider = (endpoint: string): Aptos => {
  const setting = { fullnode: endpoint, network: Network.MAINNET };
  const { client } = new AptosConfig(setting);

  const provider = async <Req, Res>(
    request: ClientRequest<Req>,
  ): Promise<ClientResponse<Res>> => {
    const isUrgent =
      request.method === "POST" && request.url.endsWith("/transactions");
    await rpcLimiter.waitForTurn(endpoint, isUrgent);
    return client.provider<Req, Res>(request);
  };

  return new Aptos(new AptosConfig({ ...setting, client: { provider } }));
};
