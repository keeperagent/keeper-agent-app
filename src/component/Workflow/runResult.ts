import { IRunEndedPayload } from "@/electron/ipcTypes";

export type IRunResult = {
  type: "success" | "warning" | "error";
  message: string;
};

// what the user reads when a run ends: "Workflow has completed: 294 passed, 6 failed"
export const getRunResult = (
  payload: IRunEndedPayload,
  translate: (key: string) => string,
): IRunResult => {
  const { error, success, failed, skipped, isRunWithCampaign } = payload;
  if (error) {
    return {
      type: "error",
      message: `${translate("workflow.runFailed")}: ${error}`,
    };
  }
  if (failed > 0 && success === 0) {
    return {
      type: "error",
      message: `${translate("workflow.allProfilesFailed")} (${failed})`,
    };
  }

  const completedText = isRunWithCampaign
    ? translate("workflow.campaignCompleted")
    : translate("workflow.workflowCompleted");
  const listCount = [
    { count: success, label: translate("workflow.profilePassed") },
    { count: failed, label: translate("workflow.profileFailed") },
    { count: skipped, label: translate("workflow.profileSkipped") },
  ]
    .filter(({ count }) => count > 0)
    .map(({ count, label }) => `${count} ${label}`);

  return {
    type: failed > 0 ? "warning" : "success",
    message: [completedText, listCount.join(", ")].filter(Boolean).join(": "),
  };
};
