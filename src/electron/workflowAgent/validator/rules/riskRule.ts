// FUNDS_RISK (warning): money steps that deserve a second look
import { WORKFLOW_TYPE } from "@/electron/constant";
import { getCatalogEntry } from "../../catalog/registry";
import { OnErrorAction } from "../../graph/schema";
import { getFlowNodes } from "../graphUtils";
import { createWarning, type GraphRule, type RuleFinding } from "../types";
import { ValidationRule } from "../validationRule";

const MAX_COMFORTABLE_PERCENT = 5;
const PERCENT_FIELDS = {
  "swapInput.slippage": "slippage",
  "swapInput.slippagePercentage": "slippage",
  slippagePercentage: "slippage",
  "swapInput.priceImpact": "price impact",
  "swapInput.maxPriceImpactPercentage": "price impact",
  "swapInput.priceImpactPercentage": "price impact",
};

export const riskRule: GraphRule = {
  id: ValidationRule.FUNDS_RISK,
  run: (graph) => {
    const findings: RuleFinding[] = [];
    getFlowNodes(graph).forEach(({ ref, type, name, fields, onError }) => {
      if (!getCatalogEntry(type)?.movesFunds) {
        return;
      }
      const addWarning = (message: string, fixHint: string) => {
        findings.push(createWarning(ref, `"${name}" ${message}`, fixHint));
      };

      Object.entries(PERCENT_FIELDS).forEach(([fieldPath, label]) => {
        const percent = fields[fieldPath];
        if (typeof percent === "number" && percent > MAX_COMFORTABLE_PERCENT) {
          addWarning(
            `allows ${percent}% ${label}`,
            "Keep it at 1% or less unless the user asked for more.",
          );
        }
      });
      if (onError === OnErrorAction.RERUN) {
        addWarning(
          "moves funds and reruns the whole thread on error",
          "A rerun repeats the earlier money steps too: use PAUSE or STOP.",
        );
      }
      if (
        type === WORKFLOW_TYPE.EVM_APPROVE_REVOKE_TOKEN &&
        fields.isUnlimitedAmount === true
      ) {
        addWarning(
          "lets the spender move an unlimited amount of the token",
          "Approve only the amount the next step needs unless the user asked for unlimited.",
        );
      }
      const { toAddress } = fields;
      if (
        type === WORKFLOW_TYPE.TRANSFER_TOKEN &&
        typeof toAddress === "string" &&
        !toAddress.includes("{{")
      ) {
        addWarning(
          "sends every profile's funds to one fixed address",
          "Confirm the recipient with the user, or use a variable such as {{DEPOSIT_ADDRESS}}.",
        );
      }
    });
    return findings;
  },
};
