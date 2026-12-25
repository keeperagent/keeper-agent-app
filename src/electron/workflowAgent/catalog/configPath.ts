import _ from "lodash";

// returns a changed copy: the config passed in stays as it was
export const setValueAtPath = (
  config: Record<string, unknown>,
  path: string,
  value: unknown,
): Record<string, unknown> => _.set(_.cloneDeep(config), path, value);

// A required value is present when it is not undefined, null, an empty
// string or an empty list. 0 and false count as present.
export const isValuePresent = (value: unknown): boolean => {
  if (value === undefined || value === null) {
    return false;
  }
  if (typeof value === "string") {
    return value.trim().length > 0;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  return true;
};
