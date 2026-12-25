// search_processors / get_processor
import _ from "lodash";
import { WORKFLOW_TYPE } from "@/electron/constant";
import { CATALOG_ENTRIES } from "../catalog/entries";
import { getCatalogEntry } from "../catalog/registry";
import type { CatalogChain, CatalogEntry } from "../catalog/types";

const MAX_PROCESSORS_PER_SEARCH = 8;

const SUMMARY_FIELDS = [
  "type",
  "title",
  "when",
  "notWhen",
  "category",
  "chain",
  "needsBrowser",
  "movesFunds",
] as const;

type ProcessorSearchInput = {
  query: string;
  chain?: CatalogChain;
  needsBrowser?: boolean;
};

const tokenize = (text: string): string[] =>
  (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
    (word) => word.length >= 2,
  );

const scoreEntry = (entry: CatalogEntry, queryWords: string[]): number => {
  const titleWords = new Set(
    tokenize(`${entry.title} ${entry.type.replace(/_/g, " ")}`),
  );
  const whenWords = new Set(tokenize(`${entry.when} ${entry.category}`));
  return queryWords.reduce((score, word) => {
    if (titleWords.has(word)) {
      return score + 3;
    }
    if (whenWords.has(word)) {
      return score + 1;
    }
    return score;
  }, 0);
};

export const searchProcessors = (input: ProcessorSearchInput) => {
  const { query, chain, needsBrowser } = input;
  const queryWords = tokenize(query);
  const getScore = (entry: CatalogEntry) => scoreEntry(entry, queryWords);
  const matches = CATALOG_ENTRIES.filter(
    (entry) =>
      entry.type !== WORKFLOW_TYPE.COMMENT &&
      (!chain || !entry.chain || entry.chain === chain) &&
      (needsBrowser === undefined || entry.needsBrowser === needsBrowser) &&
      getScore(entry) > 0,
  );

  return _.orderBy(matches, getScore, "desc")
    .slice(0, MAX_PROCESSORS_PER_SEARCH)
    .map((entry) => _.pick(entry, SUMMARY_FIELDS));
};

// the full entry minus code-only parts (adapter, defaults the model never writes)
export const getProcessorView = (type: string) => {
  const entry = getCatalogEntry(type as WORKFLOW_TYPE);
  if (!entry) {
    return null;
  }
  return _.omit(entry, [
    "adapter",
    "isConfigComplete",
    "fixedDefaults",
    "nodeType",
  ]);
};
