import { ILogMessage } from "@/redux/systemLog";

// keeps only the lines of the open campaign and workflow
export const filterByWorkflow = (
  logs: ILogMessage[],
  campaignId?: number,
  workflowId?: number,
): ILogMessage[] => {
  return logs.filter((log) => {
    // a workflow opened without a campaign: its test runs have no campaign
    const isSameCampaign = log.campaignId === (campaignId || 0);
    const isSameWorkflow = !workflowId || log.workflowId === workflowId;
    return isSameCampaign && isSameWorkflow;
  });
};

// "thread 3" or "thread: 3" finds only the lines of thread 3.
// Any other text is searched in the names, the thread and the message
export const searchLogs = (
  logs: ILogMessage[],
  searchText: string,
): ILogMessage[] => {
  if (!searchText) {
    return logs;
  }

  const threadMatch = searchText.match(/thread[,:\s]*(\d+)/i);
  if (threadMatch) {
    return logs.filter((log) => log.threadId === threadMatch[1]);
  }

  const lowerSearchText = searchText.toLowerCase();
  return logs.filter((log) =>
    [log.campaignName, log.workflowName, log.threadId, log.message]
      .join("\n")
      .toLowerCase()
      .includes(lowerSearchText),
  );
};
