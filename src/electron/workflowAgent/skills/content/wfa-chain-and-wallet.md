---
name: wfa-chain-and-wallet
description: Which nodes belong to which chain and wallet; when a wallet extension is needed; how to give a token.
load: always
version: 3
---

## Chains of nodes

| Chain                                                  | Swap nodes                      | Wallet extension (website steps only) |
| ------------------------------------------------------ | ------------------------------- | ------------------------------------- |
| EVM (Ethereum, Base, Arbitrum, Optimism, BNB, Polygon) | Uniswap, PancakeSwap, KyberSwap | MetaMask, Rabby                       |
| Solana                                                 | Jupiter                         | Phantom                               |
| Sui                                                    | Cetus                           | Martian                               |
| Aptos                                                  | none                            | Martian                               |

Balance, transfer and contract nodes take a chain type field; it must match the rest of the path.

## Rules

- Swap, transfer, balance and contract nodes work over RPC and need no wallet extension: no import or unlock node before them.
- Only website steps that use the wallet (connect, approve, confirm popups) need a wallet section. Start it with the IMPORT node alone: it also unlocks a wallet that a saved profile already has. Add an UNLOCK node only if the user asks.
- Check `list_wallet_extensions` before using a wallet node. If the extension is missing, say so; the node stays disabled until the user installs it.
- Token symbols the app knows (ETH, USDC, SOL, ...) are turned into addresses by the app in the swap, transfer, wallet balance, convert amount and approve nodes; the price, market cap and select nodes need the address itself. For other tokens ask the user for the address; never guess one.
