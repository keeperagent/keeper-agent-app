import { NUMBER_OF_COLUMN } from "@/electron/constant";

export type IColumnConfig = {
  [key: string]: string | null;
};

// example: ["col1", "col2", ..., "col30"]
export const DEFAULT_COLUMN_ORDER = Array.from(
  { length: NUMBER_OF_COLUMN },
  (_value, index) => `col${index + 1}`,
);
