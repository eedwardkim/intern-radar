import type { MatchedJob } from "./types.js";
import { dedupeMatchedJobs } from "./dedupe.js";

const MAX_PER_MESSAGE = 15;
const SLACK_API = "https://slack.com/api";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function ago(iso: string | undefined): string {
  if (!iso) return "";
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(mins) || mins < 0) return "";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 48 * 60) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

function line(j: MatchedJob): string {
  const tag = j.priority ? "*[MUST APPLY]*" : j.tier === "core" ? "*[CORE]*" : "[adj]";
  const meta = [j.location, ago(j.postedAt), j.reason].filter(Boolean).join(" · ");
  return `${tag} *${esc(j.company)}* — <${j.url}|${esc(j.title)}>${meta ? `\n      _${esc(meta)}_` : ""}`;
}

export function buildMessages(jobs: MatchedJob[], mentionUserId?: string): { text: string; blocks: unknown[] }[] {
  const sorted = dedupeMatchedJobs(jobs).sort((a, b) => {
    const aPriority = a.priority ? 0 : a.tier === "core" ? 1 : 2;
    const bPriority = b.priority ? 0 : b.tier === "core" ? 1 : 2;
    return aPriority === bPriority ? a.company.localeCompare(b.company) : aPriority - bPriority;
  });
  const messages: { text: string; blocks: unknown[] }[] = [];
  for (let i = 0; i < sorted.length; i += MAX_PER_MESSAGE) {
    const chunk = sorted.slice(i, i + MAX_PER_MESSAGE);
    const core = chunk.filter((j) => j.tier === "core").length;
    const header = `${chunk.length} new internship${chunk.length === 1 ? "" : "s"}${core ? ` (${core} core)` : ""}`;
    const mention =
      mentionUserId && chunk.some((j) => j.priority)
        ? `<@${mentionUserId}> must-not-miss internship(s) below`
        : undefined;
    const blocks: unknown[] = [];
    if (mention) blocks.push({ type: "section", text: { type: "mrkdwn", text: mention } });
    blocks.push({ type: "header", text: { type: "plain_text", text: header } });
    // Slack caps section text at 3000 chars; ~5 lines per section keeps us well under.
    for (let k = 0; k < chunk.length; k += 5) {
      blocks.push({
        type: "section",
        text: { type: "mrkdwn", text: chunk.slice(k, k + 5).map(line).join("\n") },
      });
    }
    messages.push({
      text: `${mention ? `${mention}\n` : ""}${header}: ${chunk.map((j) => `${j.company} — ${j.title}`).join("; ")}`,
      blocks,
    });
  }
  return messages;
}

export async function postToSlack(webhookUrl: string, jobs: MatchedJob[], mentionUserId?: string): Promise<void> {
  for (const msg of buildMessages(jobs, mentionUserId)) {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(msg),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`slack webhook ${res.status}: ${await res.text()}`);
  }
}

async function postMessage(token: string, body: object, what: string): Promise<void> {
  const res = await fetch(`${SLACK_API}/chat.postMessage`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const response = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || response.ok !== true) {
    throw new Error(`Slack ${what} failed${response.error ? `: ${response.error}` : `: HTTP ${res.status}`}`);
  }
}

export async function postToChannel(token: string, channel: string, jobs: MatchedJob[], mentionUserId?: string): Promise<void> {
  for (const msg of buildMessages(jobs, mentionUserId)) await postMessage(token, { channel, ...msg }, "channel post");
}

export async function postTextToChannel(token: string, channel: string, text: string): Promise<void> {
  await postMessage(token, { channel, text }, "channel post");
}

export async function dmUser(token: string, userId: string, jobs: MatchedJob[]): Promise<void> {
  const text = [
    `<@${userId}> Must-not-miss internship(s) just opened:`,
    ...dedupeMatchedJobs(jobs).map(
      (j) =>
        `• *${esc(j.company)}* — <${j.url}|${esc(j.title)}>${j.location ? ` (${esc(j.location)})` : ""}`,
    ),
  ].join("\n");
  await postMessage(token, { channel: userId, text }, "DM");
}

export async function postText(webhookUrl: string, text: string): Promise<void> {
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`slack webhook ${res.status}: ${await res.text()}`);
}
