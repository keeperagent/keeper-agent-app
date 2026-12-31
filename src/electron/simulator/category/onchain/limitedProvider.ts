import { ethers } from "ethers";
import { Connection } from "@solana/web3.js";
import { SuiGrpcClient } from "@mysten/sui/grpc";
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

export const createSuiProvider = (endpoint: string): SuiGrpcClient => {
  return new SuiGrpcClient({
    network: "mainnet",
    baseUrl: endpoint,
    fetch: async (info, init) => {
      const isUrgent = String(info).endsWith("/ExecuteTransaction");
      await rpcLimiter.waitForTurn(endpoint, isUrgent);
      return fetch(info, init);
    },
  });
};

export const createAptosProvider = (endpoint: string): Aptos => {
  const setting = {
    fullnode: endpoint,
    network: Network.MAINNET,
    transactionGenerationConfig: { defaultMaxGasAmount: 200000 },
  };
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
