import {
  FOLLOW_TWITTER_ACTION,
  LIKE_TWITTER_ACTION,
  RETEET_TWITTER_ACTION,
  TELEGRAM_SNIPER_MODE,
  WORKFLOW_TYPE,
} from "@/electron/constant";
import {
  DEFAULT_TIMEOUT,
  DEFAULT_EXTENSION_TIMEOUT,
} from "@/electron/simulator/constant";
import type {
  IFollowTwitterNodeConfig,
  ILikeTwitterNodeConfig,
  ILoginTwitterNodeConfig,
  IReplyTweetTwitterNodeConfig,
  IReTweetTwitterNodeConfig,
  ISnipeTelegramNodeConfig,
} from "@/electron/type";
import { isValuePresent } from "../configPath";
import {
  checkRequiredFields,
  defineCatalogEntry,
  outputVariableField,
} from "../defineEntry";
import { CatalogCategory, type CatalogEntry, type FieldSpec } from "../types";
import { DEFAULT_ACTIONS, FIXED_ACTIONS, commonDefaults } from "./common";

const tweetUrlField: FieldSpec = {
  path: "tweetUrl",
  type: "string",
  description:
    "Full URL of the tweet (https://x.com/<name>/status/<id>) from the user; may be a variable.",
  allowVariable: true,
};

const TWEET_URL_EXAMPLE = "https://x.com/example/status/1";

const loginTwitter = defineCatalogEntry<ILoginTwitterNodeConfig>({
  type: WORKFLOW_TYPE.LOGIN_TWITTER,
  title: "Log in to Twitter/X",
  category: CatalogCategory.SOCIAL,
  when: "Sign the profile's browser in to Twitter/X before follow, like, retweet or reply nodes.",
  notWhen:
    "Not needed when the profile is already signed in. It opens the login page itself: no OPEN_URL before it.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    {
      path: "username",
      type: "string",
      description:
        "Twitter username. For many profiles use a variable such as {{TWITTER_USERNAME}}.",
      allowVariable: true,
    },
    {
      path: "password",
      type: "string",
      sensitive: true,
      description:
        "Password, only as a variable the user fills, e.g. {{TWITTER_PASSWORD}}. Never write the password itself.",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_EXTENSION_TIMEOUT),
  version: "v1.1",
  required: ["username", "password"],
  examples: [
    {
      description: "Log in with each profile's own account",
      fields: {
        username: "{{TWITTER_USERNAME}}",
        password: "{{TWITTER_PASSWORD}}",
      },
    },
  ],
});

const followTwitter = defineCatalogEntry<IFollowTwitterNodeConfig>({
  type: WORKFLOW_TYPE.FOLLOW_TWITTER,
  title: "Follow or unfollow a Twitter/X account",
  category: CatalogCategory.SOCIAL,
  when: "Follow (or unfollow) an account from the profile's Twitter/X; does nothing when already done.",
  notWhen:
    "Not before the profile is signed in (LOGIN_TWITTER). It opens the account page itself: no OPEN_URL needed.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    {
      path: "accountUrl",
      type: "string",
      description:
        "Full URL of the account (https://x.com/<name>) from the user; may be a variable.",
      allowVariable: true,
    },
    {
      path: "action",
      type: "enum",
      enum: Object.values(FOLLOW_TWITTER_ACTION),
      default: FOLLOW_TWITTER_ACTION.FOLLOW,
      description: "FOLLOW or UNFOLLOW.",
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  required: ["accountUrl"],
  examples: [
    {
      description: "Follow an account",
      fields: { accountUrl: "https://x.com/example", action: "FOLLOW" },
    },
  ],
});

const likeTwitter = defineCatalogEntry<ILikeTwitterNodeConfig>({
  type: WORKFLOW_TYPE.LIKE_TWITTER,
  title: "Like or unlike a tweet",
  category: CatalogCategory.SOCIAL,
  when: "Like (or unlike) one tweet from the profile's Twitter/X; does nothing when already done.",
  notWhen:
    "Not before the profile is signed in (LOGIN_TWITTER). It opens the tweet itself: no OPEN_URL needed.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    tweetUrlField,
    {
      path: "action",
      type: "enum",
      enum: Object.values(LIKE_TWITTER_ACTION),
      default: LIKE_TWITTER_ACTION.LIKE,
      description: "LIKE or UNLIKE.",
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  required: ["tweetUrl"],
  examples: [
    {
      description: "Like a tweet",
      fields: { tweetUrl: TWEET_URL_EXAMPLE, action: "LIKE" },
    },
  ],
});

const retweetTwitter = defineCatalogEntry<IReTweetTwitterNodeConfig>({
  type: WORKFLOW_TYPE.RETWEET_TWITTER,
  title: "Retweet a tweet, or undo the retweet",
  category: CatalogCategory.SOCIAL,
  when: "Retweet one tweet from the profile's Twitter/X (or undo it); does nothing when already done.",
  notWhen:
    "Not to answer a tweet (use REPLY_TWITTER). Needs a signed-in profile (LOGIN_TWITTER); it opens the tweet itself.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    tweetUrlField,
    {
      path: "action",
      type: "enum",
      enum: Object.values(RETEET_TWITTER_ACTION),
      default: RETEET_TWITTER_ACTION.RETWEET,
      description: "RETWEET or UNDO_RETWEET.",
      allowVariable: false,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  required: ["tweetUrl"],
  examples: [
    {
      description: "Retweet",
      fields: { tweetUrl: TWEET_URL_EXAMPLE, action: "RETWEET" },
    },
  ],
});

const replyTwitter = defineCatalogEntry<IReplyTweetTwitterNodeConfig>({
  type: WORKFLOW_TYPE.REPLY_TWITTER,
  title: "Reply to a tweet",
  category: CatalogCategory.SOCIAL,
  when: "Post a reply under one tweet from the profile's Twitter/X.",
  notWhen:
    "It posts again on every run and every loop round. Needs a signed-in profile (LOGIN_TWITTER); it opens the tweet itself.",
  needsBrowser: true,
  movesFunds: false,
  agentFields: [
    tweetUrlField,
    {
      path: "comment",
      type: "string",
      description:
        "Text of the reply; may contain variables (e.g. text a RUN_AGENT node wrote per profile).",
      allowVariable: true,
    },
  ],
  fixedDefaults: { ...DEFAULT_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  required: ["tweetUrl", "comment"],
  examples: [
    {
      description: "Reply to a tweet",
      fields: { tweetUrl: TWEET_URL_EXAMPLE, comment: "Great news!" },
    },
  ],
});

const snipeTelegram = defineCatalogEntry<ISnipeTelegramNodeConfig>({
  type: WORKFLOW_TYPE.SNIPE_TELEGRAM,
  title: "Wait for a new Telegram message",
  category: CatalogCategory.SOCIAL,
  when: "Pause the profile until a new message arrives in a Telegram chat or channel, then save its text to a variable.",
  notWhen:
    "Not to send a message (use SEND_TELEGRAM). It waits without a limit, and the bot from Settings must be in that chat.",
  needsBrowser: false,
  movesFunds: false,
  agentFields: [
    {
      path: "chatId",
      type: "string",
      description:
        "Chat id or channel username to listen to, from the user. Leave empty for the chat set in Settings.",
      allowVariable: false,
    },
    {
      path: "profileMode",
      type: "enum",
      enum: Object.values(TELEGRAM_SNIPER_MODE),
      default: TELEGRAM_SNIPER_MODE.ONE_EVENT_ONE_PROFILE,
      description:
        "ONE_EVENT_ONE_PROFILE: each message wakes one profile; ONE_EVENT_ALL_PROFILE: each message wakes every profile.",
      allowVariable: false,
    },
    outputVariableField("TELEGRAM_MESSAGE", "the message text"),
  ],
  fixedDefaults: { ...FIXED_ACTIONS },
  commonDefaults: commonDefaults(DEFAULT_TIMEOUT),
  version: "v1.1",
  outputVariable: {
    field: "variable",
    type: "string",
    description: "Text of the message",
  },
  required: ["variable"],
  // the bot token comes from Settings, never from the model
  adapter: async (fields, context) => {
    const { telegramSettings } = context;
    const botToken = telegramSettings?.botToken || "";
    const chatId = isValuePresent(fields.chatId)
      ? fields.chatId
      : telegramSettings?.chatId || "";
    const needsInput: string[] = [];
    if (!isValuePresent(botToken)) {
      needsInput.push("botToken");
    }
    if (!isValuePresent(chatId)) {
      needsInput.push("chatId");
    }
    return {
      config: {
        botToken,
        chatId,
      } as Partial<ISnipeTelegramNodeConfig>,
      needsInput,
      keepExisting: ["botToken"],
    };
  },
  isConfigComplete: (config) =>
    checkRequiredFields(config, ["variable", "botToken", "chatId"]),
  examples: [
    {
      description: "Wait for the next post of a channel",
      fields: { chatId: "@example_channel", variable: "TELEGRAM_MESSAGE" },
    },
  ],
});

export const SOCIAL_ENTRIES: CatalogEntry[] = [
  loginTwitter,
  followTwitter,
  likeTwitter,
  retweetTwitter,
  replyTwitter,
  snipeTelegram,
];
