import { sources } from "./companies.js";
import { orieSources } from "./companies-orie.js";
import { classify, type FilterOptions, type Verdict } from "./filter.js";
import { classifyOrie } from "./orie.js";
import { postText, postTextToChannel, postToChannel, postToSlack } from "./slack.js";
import { STATE_PATH } from "./state.js";
import type { MatchedJob, RawJob, Source } from "./types.js";

export interface Delivery {
  post(jobs: MatchedJob[]): Promise<void>;
  alert(text: string): Promise<void>;
}

export interface Profile {
  id: string;
  sources: Source[];
  classify(job: RawJob, opts: FilterOptions): Verdict;
  statePath: string;
  openPath: string;
  /** DRY_RUN only writes the open snapshot when its path is set explicitly. */
  openPathIsExplicit: boolean;
  delivery?: Delivery;
  /** Leave state untouched without a delivery, so jobs aren't marked seen before anyone is told. */
  requiresDelivery: boolean;
  userId?: string;
}

const webhookDelivery = (url: string, userId: string | undefined): Delivery => ({
  post: (jobs) => postToSlack(url, jobs, userId),
  alert: (text) => postText(url, text),
});

const channelDelivery = (token: string, channel: string, userId: string): Delivery => ({
  post: (jobs) => postToChannel(token, channel, jobs, userId),
  alert: (text) => postTextToChannel(token, channel, text),
});

export function loadProfiles(env: NodeJS.ProcessEnv = process.env): Profile[] {
  const webhook = env.SLACK_WEBHOOK_URL;
  const kaitlynWebhook = env.SLACK_WEBHOOK_URL_KAITLYN;
  const kaitlynUserId = env.SLACK_USER_ID_KAITLYN || "U0D0R3UV1TL";
  const kaitlynChannel = env.SLACK_CHANNEL_ID_KAITLYN || "C0D0T581YSV";

  return [
    {
      id: "edward",
      sources,
      classify,
      statePath: STATE_PATH,
      openPath: env.OPEN_PATH ?? "state/open.json",
      openPathIsExplicit: Boolean(env.OPEN_PATH),
      delivery: webhook ? webhookDelivery(webhook, env.SLACK_USER_ID) : undefined,
      requiresDelivery: false,
      userId: env.SLACK_USER_ID,
    },
    {
      id: "kaitlyn",
      sources: [...sources, ...orieSources],
      classify: classifyOrie,
      statePath: env.STATE_PATH_KAITLYN || "state/kaitlyn-seen.json",
      openPath: env.OPEN_PATH_KAITLYN || "state/kaitlyn-open.json",
      openPathIsExplicit: Boolean(env.OPEN_PATH_KAITLYN),
      delivery: kaitlynWebhook
        ? webhookDelivery(kaitlynWebhook, kaitlynUserId)
        : env.SLACK_BOT_TOKEN
          ? channelDelivery(env.SLACK_BOT_TOKEN, kaitlynChannel, kaitlynUserId)
          : undefined,
      requiresDelivery: true,
      userId: kaitlynUserId,
    },
  ];
}
