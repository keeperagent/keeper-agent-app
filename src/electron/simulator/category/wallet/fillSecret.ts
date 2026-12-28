import { Locator } from "playwright-core";

// Playwright writes the typed text in its error: fill("apple"). This error only has the name of the field:
// can not fill "seed word 3": TimeoutError
export const fillSecret = async (
  input: Locator | undefined,
  value: string,
  fieldName: string,
) => {
  try {
    await input?.fill(value);
  } catch (err: any) {
    throw new Error(`can not fill "${fieldName}": ${err?.name || "Error"}`);
  }
};
