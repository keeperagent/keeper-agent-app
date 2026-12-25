// Loads what the user has set up in the app, so the agent's workflow can be
// checked against it before it is saved:
// - variables that exist when the workflow starts: {{TOKEN}} is a mistake if
//   nothing sets TOKEN
// - node endpoint groups (RPC): an on-chain node must use one that exists
// - installed wallets: a MetaMask node cannot run without MetaMask
// - Telegram bot token and chat id: filled into the Telegram node
// Loaded once per chat turn.
import { nodeEndpointGroupDB } from "@/electron/database/nodeEndpointGroup";
import { preferenceService } from "@/electron/service/preference";
import { loadInstalledExtensions } from "./dataSources";
import type { WorkflowAgentSession } from "../session";
import type { ValidationContext } from "../validator";
import { createSetupCheck } from "./setupCheck";
import { listInstalledWalletKeys } from "../toolOutput/walletExtensions";
import { listAvailableVariables } from "./listAvailableVariables";
import { generateWalletPassword } from "./walletPassword";

const MAX_ENDPOINT_GROUPS = 500;

export const loadValidationContext = async (
  session: WorkflowAgentSession,
): Promise<ValidationContext> => {
  const [
    variables,
    [groupResult, groupErr],
    installedExtensions,
    [preference],
  ] = await Promise.all([
    listAvailableVariables({
      workflowId: session.workflowId,
      campaignId: session.campaignId,
    }),
    nodeEndpointGroupDB.getListNodeEndpointGroup(1, MAX_ENDPOINT_GROUPS),
    loadInstalledExtensions(),
    preferenceService.getOnePreference(),
  ]);
  if (groupErr) {
    throw groupErr;
  }

  return {
    availableVariables: variables.variables.map((variable) => variable.name),
    nodeEndpointGroups: (groupResult?.data || [])
      .filter((group) => group.id)
      .map((group) => ({
        id: group.id as number,
        chain: String(group.chainType || ""),
      })),
    getSetupIssues: createSetupCheck(
      listInstalledWalletKeys(installedExtensions),
    ),
    adapterContext: {
      // variable name → profile field, for UPDATE_PROFILE
      campaignColumns: Object.fromEntries(
        variables.variables
          .filter((variable) => variable.column)
          .map((variable) => [variable.name, variable.column as string]),
      ),
      // one per turn: every wallet node built in it shares the password
      generatedWalletPassword: generateWalletPassword(),
      evmChainIdByGroup: Object.fromEntries(
        (groupResult?.data || [])
          .filter((group) => group.id && group.chainId)
          .map((group) => [group.id, Number(group.chainId)]),
      ),
      telegramSettings: {
        botToken: preference?.botTokenTelegram || "",
        chatId: preference?.chatIdTelegram
          ? String(preference.chatIdTelegram)
          : "",
      },
    },
  };
};
