// Finds selectors for the element the agent uses, so the workflow can find it
// again later. Reads the element (text, role, attributes), makes possible
// selectors from it, and keeps only those that match this one element.
import type { ElementHandle, Locator, Page } from "playwright-core";
import {
  buildSelectorCandidates,
  toPositionSelector,
} from "./selectorCandidates";
import { collectElementFacts } from "./pageScripts";

// a present element answers in milliseconds
const ELEMENT_TIMEOUT_MS = 5000;

// {{VAR}} in a selector becomes the value used while recording
export const fillVariables = (
  selector: string,
  variableValues: Record<string, string>,
): string =>
  selector.replace(
    /\{\{\s*([A-Z0-9_]+)\s*\}\}/g,
    // `??` on purpose: an empty-string value must still replace the placeholder
    (match, name: string) => variableValues[name] ?? match,
  );

// how many elements the selector matches, and the place of ours among them
// (-1: not one of them)
const findMatch = async (
  page: Page,
  selector: string,
  element: ElementHandle,
): Promise<{ count: number; index: number }> => {
  try {
    return await page.locator(selector).evaluateAll(
      (matches, expected) => ({
        count: matches.length,
        index: matches.indexOf(expected as HTMLElement),
      }),
      element,
    );
  } catch {
    return { count: 0, index: -1 };
  }
};

// Selectors that match only this element, best first. When none does, the
// first one that finds it gets a position: "(//button[…])[2]"
export const buildSelector = async (input: {
  page: Page;
  target: Locator;
  variableValues: Record<string, string>;
}): Promise<string[]> => {
  const { page, target, variableValues } = input;
  const element = await target.elementHandle({ timeout: ELEMENT_TIMEOUT_MS });
  if (!element) {
    return [];
  }

  const facts = await element.evaluate(collectElementFacts);
  const candidates = buildSelectorCandidates(facts, variableValues);

  const unique: string[] = [];
  let positioned: string | null = null;
  for (const candidate of candidates) {
    const selector = fillVariables(candidate, variableValues);
    const { count, index } = await findMatch(page, selector, element);
    if (index >= 0 && count === 1) {
      unique.push(candidate);
    } else if (index >= 0 && !positioned) {
      positioned = toPositionSelector(candidate, index + 1);
    }
  }

  await element.dispose();
  if (unique.length === 0 && positioned) {
    return [positioned];
  }
  return unique;
};
