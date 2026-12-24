// Functions that run inside the page (Playwright `evaluate`)
import type { ElementFacts } from "./selectorCandidates";

// reads what is needed to build a selector for the element
export const collectElementFacts = (element: Element): ElementFacts => {
  const attribute = (name: string) => element.getAttribute(name);
  const testIdAttribute = [
    "data-testid",
    "data-test",
    "data-qa",
    "data-cy",
  ].find((name) => attribute(name));

  // the page area the element is in, to tell apart buttons with the same text
  const area = element.parentElement?.closest(
    "header,nav,footer,aside,main,form,dialog,[role=banner],[role=navigation],[role=contentinfo],[role=complementary],[role=main],[role=form],[role=dialog],[role=alertdialog]",
  );
  let landmarkXpath: string | null = null;
  if (area) {
    const areaRole = area.getAttribute("role");
    landmarkXpath = areaRole
      ? `//*[@role="${areaRole}"]`
      : `//${area.tagName.toLowerCase()}`;
  }

  const isInputButton = element.matches(
    "input[type=submit],input[type=button],input[type=reset]",
  );

  return {
    tag: element.tagName.toLowerCase(),
    role: attribute("role"),
    text: (element as HTMLElement).innerText || element.textContent,
    id: attribute("id"),
    testId: testIdAttribute
      ? { attribute: testIdAttribute, value: attribute(testIdAttribute) || "" }
      : null,
    ariaLabel: attribute("aria-label"),
    placeholder: attribute("placeholder"),
    nameAttribute: attribute("name"),
    buttonValue: isInputButton ? attribute("value") : null,
    landmarkXpath,
  };
};
