import {
  IFollowTwitterNodeConfig,
  ILikeTwitterNodeConfig,
  ILoginTwitterNodeConfig,
  IReTweetTwitterNodeConfig,
  IReplyTweetTwitterNodeConfig,
} from "@/electron/type";
import { Twitter } from "@/electron/simulator/category/social/twitter";
import { WORKFLOW_TYPE } from "@/electron/constant";
import { WorkflowRunnerArgs, NodeHandler } from "./index";
import { ThreadManager } from "./threadManager";

export class TwitterWorkflow {
  threadManager: ThreadManager;
  private twitter: Twitter;

  constructor({ threadManager }: WorkflowRunnerArgs) {
    this.threadManager = threadManager;
    this.twitter = new Twitter();
  }

  loginTwitter: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ILoginTwitterNodeConfig>({
      flowProfile,
      taskName: "loginTwitter",

      taskFn: this.twitter.loginTwitter,
    });

  followTwitter: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IFollowTwitterNodeConfig>({
      flowProfile,
      taskName: "followTwitter",

      taskFn: this.twitter.followAccount,
    });

  likeTweet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<ILikeTwitterNodeConfig>({
      flowProfile,
      taskName: "likeTweet",

      taskFn: this.twitter.likeTweet,
    });

  reTweet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IReTweetTwitterNodeConfig>({
      flowProfile,
      taskName: "reTweet",

      taskFn: this.twitter.reTweet,
    });

  replyTweet: NodeHandler = (flowProfile) =>
    this.threadManager.runNormalTask<IReplyTweetTwitterNodeConfig>({
      flowProfile,
      taskName: "replyTweet",

      taskFn: this.twitter.replyTweet,
    });
}

export const registerTwitterHandlers = (
  handlers: Map<string, NodeHandler>,
  args: WorkflowRunnerArgs,
) => {
  const s = new TwitterWorkflow(args);
  handlers.set(WORKFLOW_TYPE.LOGIN_TWITTER, s.loginTwitter);
  handlers.set(WORKFLOW_TYPE.FOLLOW_TWITTER, s.followTwitter);
  handlers.set(WORKFLOW_TYPE.LIKE_TWITTER, s.likeTweet);
  handlers.set(WORKFLOW_TYPE.RETWEET_TWITTER, s.reTweet);
  handlers.set(WORKFLOW_TYPE.REPLY_TWITTER, s.replyTweet);
};
