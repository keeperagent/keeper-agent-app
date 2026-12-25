// Flow control and AI nodes: LOOP, STOP_SCRIPT, GENERATE_IMAGE, DEBATE.
import _ from "lodash";
import { WORKFLOW_TYPE } from "@/electron/constant";
import {
  DEFAULT_TIMEOUT,
  DEFAULT_EXTENSION_TIMEOUT,
} from "@/electron/simulator/constant";
import { DEFAULT_SLEEP_TIME } from "@/config/constant";
import {
  GOOGLE_IMAGE_ASPECT_RATIO,
  LLMProvider,
  OPENAI_IMAGE_QUALITY,
  OPENAI_IMAGE_SIZE,
} from "@/electron/type";
import type {
  IDebateNodeConfig,
  IGenerateImageNodeConfig,
  ILoopNodeConfig,
  IStopWorkflowNodeConfig,
} from "@/electron/type";
import { isValuePresent } from "../configPath";
import {
  checkRequiredFields,
  defineCatalogEntry,
  outputVariableField,
} from "../defineEntry";
import { CatalogCategory, type CatalogEntry, type FieldSpec } from "../types";
import { FIXED_ACTIONS, commonDefaults } from "./common";

const loop = defineCatalogEntry<ILoopNodeConfig>({
  type: WORKFLOW_TYPE.LOOP,
  title: "Repeat earlier steps a number of times",
  category: CatalogCategory.LOGIC,
  when: "Place it after the steps to repeat: its SUCCESS edge goes back to the first of them, its ERROR edge to the next step.",
  notWhen:
    "Not to repeat the whole workflow per profile or round (the campaign does that). Always limited: it cannot run forever.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "loop",
      type: "number",
      unit: "times the repeated steps run in total (1 = no repeat)",
      description:
        "How many times the steps run, 1 or more. When they move funds, use only the number the user gave.",
      allowVariable: false,
    },
  ],
  fixedDefaults: {},
  commonDefaults: { sleep: DEFAULT_SLEEP_TIME },
  version: "v1.1",
  required: ["loop"],
  isConfigComplete: (config) => {
    const rounds = Number(_.get(config, "loop"));
    const isValid = Number.isInteger(rounds) && rounds >= 1;
    return { ok: isValid, missing: isValid ? [] : ["loop"] };
  },
  examples: [
    { description: "Run the steps before it 5 times", fields: { loop: 5 } },
  ],
});

const stopScript = defineCatalogEntry<IStopWorkflowNodeConfig>({
  type: WORKFLOW_TYPE.STOP_SCRIPT,
  title: "Stop the whole workflow for every profile",
  category: CatalogCategory.LOGIC,
  when: "Only when the user asks to stop everything on some event, e.g. stop all profiles once the price target is hit.",
  notWhen:
    'Not to end one profile (just end its path, or use onError "STOP"): this stops every running profile and marks them done.',
  needsBrowser: false,
  movesFunds: false,
  agentFields: [],
  fixedDefaults: {
    onSuccess: FIXED_ACTIONS.onSuccess,
    onError: FIXED_ACTIONS.onError,
  },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  required: [],
  examples: [{ description: "Stop every profile", fields: {} }],
});

const IMAGE_PROVIDERS = [LLMProvider.OPENAI, LLMProvider.GEMINI];

const DEFAULT_IMAGE_MODEL: Record<string, string> = {
  [LLMProvider.OPENAI]: "gpt-4o",
  [LLMProvider.GEMINI]: "imagen-3.0-generate-001",
};

const generateImage = defineCatalogEntry<IGenerateImageNodeConfig>({
  type: WORKFLOW_TYPE.GENERATE_IMAGE,
  title: "Generate an image with AI and save it to a file",
  category: CatalogCategory.AGENT,
  when: "Create an image from a prompt (OpenAI or Gemini) and get its file path, e.g. for UPLOAD_FILE or a token launch.",
  notWhen:
    "Not for text (use RUN_AGENT). Needs the provider's API key in Settings. Every profile writes to the same folder and file name.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "prompt",
      type: "string",
      description: "What the image shows; may contain variables.",
      allowVariable: true,
    },
    {
      path: "provider",
      type: "enum",
      enum: IMAGE_PROVIDERS,
      default: LLMProvider.OPENAI,
      description: "Which AI provider draws the image.",
      allowVariable: false,
    },
    {
      path: "model",
      type: "string",
      description:
        "Image model of the provider. Leave it out for the app's default unless the user named one.",
      allowVariable: false,
    },
    {
      path: "size",
      type: "enum",
      enum: Object.values(OPENAI_IMAGE_SIZE),
      default: OPENAI_IMAGE_SIZE.SIZE_1024_1024,
      description: "Image size in pixels (openai only).",
      allowVariable: false,
    },
    {
      path: "quality",
      type: "enum",
      enum: Object.values(OPENAI_IMAGE_QUALITY),
      default: OPENAI_IMAGE_QUALITY.MEDIUM,
      description: "Image quality (openai only).",
      allowVariable: false,
    },
    {
      path: "aspectRatio",
      type: "enum",
      enum: Object.values(GOOGLE_IMAGE_ASPECT_RATIO),
      default: GOOGLE_IMAGE_ASPECT_RATIO.SQUARE,
      description: "Image shape (gemini only).",
      allowVariable: false,
    },
    {
      path: "folderPath",
      type: "string",
      description:
        "Absolute folder on the user's computer. Never guess it: ask, or leave it for the user.",
      allowVariable: false,
    },
    {
      path: "fileName",
      type: "string",
      description: 'File name; ".png" is added when missing.',
      allowVariable: false,
    },
    outputVariableField("IMAGE_PATH", "the path of the saved image"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT * 3),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "string",
    description: "Absolute path of the image file",
  },
  required: ["prompt", "folderPath", "fileName", "variable"],
  adapter: async (fields, _context, savedConfig) => {
    const provider = String(fields.provider || LLMProvider.OPENAI);
    const isOldModel =
      Boolean(savedConfig) &&
      savedConfig?.provider !== provider &&
      savedConfig?.model === fields.model;
    if (isValuePresent(fields.model) && !isOldModel) {
      return { config: {}, needsInput: [] };
    }
    return {
      config: {
        model: DEFAULT_IMAGE_MODEL[provider] || "",
      } as Partial<IGenerateImageNodeConfig>,
      needsInput: [],
    };
  },
  isConfigComplete: (config) =>
    checkRequiredFields(config, [
      "prompt",
      "model",
      "folderPath",
      "fileName",
      "variable",
    ]),
  examples: [
    {
      description: "Draw a token logo",
      fields: {
        prompt: "A round logo of a smiling cat",
        folderPath: "/Users/me/images",
        fileName: "logo",
        variable: "IMAGE_PATH",
      },
    },
  ],
});

const DEFAULT_JUDGE_PROMPT =
  "You are an impartial judge. Review the debate above and deliver a final verdict. Identify the strongest arguments, acknowledge valid points from both sides, and provide a clear, unbiased conclusion.";

const agentProfileField = (path: string, who: string): FieldSpec => ({
  path,
  type: "number",
  unit: "id of an agent profile",
  description: `Agent profile that plays ${who}. Only an id the user gave; leave it out to use the default model.`,
  allowVariable: false,
});

const debate = defineCatalogEntry<IDebateNodeConfig>({
  type: WORKFLOW_TYPE.DEBATE,
  title: "Let two AI agents debate a topic, then a judge decides",
  category: CatalogCategory.AGENT,
  when: "Get a balanced verdict on a question (e.g. buy or wait) from two opposing AI views and a judge.",
  notWhen:
    "Not for a plain answer or summary (use RUN_AGENT: one call instead of several per round).",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "topic",
      type: "string",
      description: "The question to debate; may contain variables.",
      allowVariable: true,
    },
    {
      path: "agentAPersona",
      type: "string",
      description: "Role and position of the first agent.",
      allowVariable: true,
    },
    {
      path: "agentBPersona",
      type: "string",
      description: "Role and position of the second, opposing agent.",
      allowVariable: true,
    },
    {
      path: "judgePrompt",
      type: "string",
      default: DEFAULT_JUDGE_PROMPT,
      description:
        "What the judge must decide and how to answer. Ask for one fixed word when a CHECK_CONDITION reads the result.",
      allowVariable: true,
    },
    {
      path: "rounds",
      type: "number",
      unit: "debate rounds",
      default: 3,
      description: "How many times each agent speaks; more rounds cost more.",
      allowVariable: false,
    },
    agentProfileField("agentAProfileId", "the first agent"),
    agentProfileField("agentBProfileId", "the second agent"),
    agentProfileField("judgeAgentProfileId", "the judge"),
    {
      path: "includeTranscript",
      type: "boolean",
      default: false,
      description: "true: the result also holds the whole debate.",
      allowVariable: false,
    },
    outputVariableField("DEBATE_OUTPUT", "the judge's verdict"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT * 6),
  version: "v1.0",
  outputVariable: {
    field: "variable",
    type: "string",
    description: "The judge's verdict (with the transcript when asked for)",
  },
  required: ["topic", "agentAPersona", "agentBPersona", "variable"],
  examples: [
    {
      description: "Debate whether to buy",
      fields: {
        topic: "Should we buy ETH at {{ETH_PRICE}} USD today?",
        agentAPersona: "An optimistic trader who argues for buying",
        agentBPersona: "A careful risk manager who argues for waiting",
        judgePrompt: "Decide who is right. Answer with one word: BUY or WAIT.",
        variable: "DEBATE_OUTPUT",
      },
    },
  ],
});

export const FLOW_ENTRIES: CatalogEntry[] = [
  loop,
  stopScript,
  generateImage,
  debate,
];
