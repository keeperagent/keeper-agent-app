import _ from "lodash";

export type ElementFacts = {
  tag: string; // lower case
  role?: string | null; // the role attribute in the HTML
  accessibleName?: string | null; // ≤ 40 chars in practice
  text?: string | null;
  id?: string | null;
  testId?: { attribute: string; value: string } | null; // data-testid | data-test | data-qa
  ariaLabel?: string | null;
  placeholder?: string | null;
  nameAttribute?: string | null;
  landmarkXpath?: string | null; // "//header": the page area it is in
};

const MAX_TEXT_LENGTH = 40;

// written by a person: only words, like "swap-button" or "amount_in".
// Generated ids have digits or symbols (":r1a:", "radix-12")
const isStableId = (id: string): boolean => /^[a-z]+([-_][a-z]+)*$/i.test(id);

const cleanText = (value?: string | null): string | null => {
  const text = (value || "").replace(/\s+/g, " ").trim();
  if (!text || text.length > MAX_TEXT_LENGTH) {
    return null;
  }
  return text;
};

// text that is safe to save in a selector:
// - a value from the user's request ("USDC") becomes {{TOKEN}}, so the same
//   workflow works for another token
// - other text with a number ("Balance: 12.5") is not used: it can change
const toStableText = (
  value: string | null | undefined,
  variableValues: Record<string, string>,
): string | null => {
  const text = cleanText(value);
  if (!text) {
    return null;
  }
  const variable = _.findKey(
    variableValues,
    (variableValue) =>
      variableValue?.trim().toLowerCase() === text.toLowerCase(),
  );
  if (variable) {
    return `{{${variable}}}`;
  }
  return /\d/.test(text) ? null : text;
};

// an XPath string literal for any text: "…", '…' or concat() when it has both
export const xpathLiteral = (value: string): string => {
  if (!value.includes('"')) {
    return `"${value}"`;
  }
  if (!value.includes("'")) {
    return `'${value}'`;
  }
  const parts = value.split('"').map((part) => `"${part}"`);
  return `concat(${parts.join(", '\"', ")})`;
};

// a div acting as a button is matched by its role, so its wrapping divs do
// not match too
const elementStep = (facts: ElementFacts): string =>
  facts.role ? `*[@role=${xpathLiteral(facts.role)}]` : facts.tag;

// how the element looks to the user: text, aria-label, placeholder or value
const buildVisiblePaths = (
  facts: ElementFacts,
  variableValues: Record<string, string>,
): string[] => {
  const step = elementStep(facts);
  const text = toStableText(facts.text, variableValues);
  const label = toStableText(facts.ariaLabel, variableValues);
  const placeholder = cleanText(facts.placeholder);
  const name = toStableText(facts.accessibleName, variableValues);
  const paths: string[] = [];

  if (text) {
    const literal = xpathLiteral(text);
    paths.push(`${step}[normalize-space(.)=${literal}]`);
    // the first one also reads hidden text ("Connect" + a hidden
    // "Connecting" on jup.ag); this one matches the visible text alone
    paths.push(`${step}[.//text()[normalize-space(.)=${literal}]]`);
  }
  if (label) {
    paths.push(`${step}[@aria-label=${xpathLiteral(label)}]`);
  }
  if (placeholder) {
    paths.push(`${facts.tag}[@placeholder=${xpathLiteral(placeholder)}]`);
  }
  // <input type="submit" value="Search"> has no text and no label
  if (name && !text && !label && facts.tag === "input") {
    paths.push(`input[@value=${xpathLiteral(name)}]`);
  }
  return paths;
};

export const buildSelectorCandidates = (
  facts: ElementFacts,
  variableValues: Record<string, string> = {},
): string[] => {
  const { tag, testId, landmarkXpath, id, nameAttribute } = facts;
  const paths = buildVisiblePaths(facts, variableValues);
  const selectors: string[] = [];

  if (testId?.value) {
    selectors.push(`//*[@${testId.attribute}=${xpathLiteral(testId.value)}]`);
  }
  selectors.push(...paths.map((path) => `//${path}`));
  if (landmarkXpath) {
    selectors.push(...paths.map((path) => `${landmarkXpath}//${path}`));
  }
  if (id && isStableId(id)) {
    selectors.push(`//*[@id=${xpathLiteral(id)}]`);
  }
  if (nameAttribute && isStableId(nameAttribute)) {
    selectors.push(`//${tag}[@name=${xpathLiteral(nameAttribute)}]`);
  }
  return selectors.map((selector) => `xpath=${selector}`);
};

// the last resort when no selector is unique: "(//button[…])[2]"
export const toPositionSelector = (
  selector: string,
  position: number,
): string => `xpath=(${selector.replace(/^xpath=/, "")})[${position}]`;
