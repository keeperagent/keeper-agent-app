// search_processors and get_processor.
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { TOOL_KEYS } from "@/electron/constant";
import { safeStringify } from "@/electron/agentCore/utils";
import {
  getProcessorView,
  searchProcessors,
} from "@/electron/workflowAgent/toolOutput";
import { CatalogChain } from "@/electron/workflowAgent/catalog/types";

const MAX_SEARCHES = 6;
const MAX_TYPES = 10;

const searchItemSchema = z.object({
  query: z
    .string()
    .describe(
      "Keywords for the step, e.g. 'swap jupiter', 'click button', 'telegram message'.",
    ),
  chain: z.nativeEnum(CatalogChain).optional(),
  needsBrowser: z
    .boolean()
    .optional()
    .describe("true: only browser steps; false: only steps without a browser."),
});

const searchSchema = z.object({
  searches: z
    .array(searchItemSchema)
    .min(1)
    .max(MAX_SEARCHES)
    .describe(
      "Every search the plan needs, in one call. Only for steps whose type you do not know yet.",
    ),
});

export const searchProcessorsTool = () =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.SEARCH_PROCESSORS,
    description:
      `Find processors (node types) for steps whose type you do not know. Give all searches in one call (up to ${MAX_SEARCHES}). ` +
      "Each returns short summaries: type, title, when to use it, the trap it is confused with and whether it moves funds. " +
      "If you already know a type, skip the search and call get_processor.",
    schema: searchSchema as any,
    func: async ({ searches }: z.infer<typeof searchSchema>) =>
      safeStringify({
        results: searches.map((search) => ({
          query: search.query,
          processors: searchProcessors(search),
        })),
      }),
  });

const getSchema = z.object({
  types: z
    .array(z.string())
    .min(1)
    .max(MAX_TYPES)
    .describe(
      "Every type the plan uses, in one call, e.g. ['IMPORT_PHANTOM_WALLET', 'SWAP_JUPITER'].",
    ),
});

export const getProcessorTool = () =>
  new DynamicStructuredTool({
    name: TOOL_KEYS.GET_PROCESSOR,
    description:
      `The full description of processors: the only fields you may set (with types, units, defaults and which accept {{variables}}), ` +
      `required fields, the variables it sets, examples and the chain or wallet. Give every type you need in one call (up to ${MAX_TYPES}). ` +
      "Not needed for website steps recorded by the browser tools: those nodes come filled in.",
    schema: getSchema as any,
    func: async ({ types }: z.infer<typeof getSchema>) => {
      const uniqueTypes = [...new Set(types)];
      const processors = uniqueTypes
        .map((type) => getProcessorView(type))
        .filter(Boolean);
      const unknownTypes = uniqueTypes.filter(
        (type) => !getProcessorView(type),
      );

      return safeStringify({
        processors,
        ...(unknownTypes.length > 0
          ? {
              error: `Unknown processor types: ${unknownTypes.join(", ")}. Use search_processors.`,
            }
          : {}),
      });
    },
  });
