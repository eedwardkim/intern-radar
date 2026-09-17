import type { MatchedJob } from "./types.js";

const MAX_PER_MESSAGE = 15;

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
  const tag = j.tier === "core" ? "*[CORE]*" : "[adj]";
  const meta = [j.location, ago(j.postedAt), j.reason].filter(Boolean).join(" · ");
  return `${tag} *${esc(j.company)}* — <${j.url}|${esc(j.title)}>${meta ? `\n      _${esc(meta)}_` : ""}`;
}

export function buildMessages(jobs: MatchedJob[]): { text: string; blocks: unknown[] }[] {
  const sorted = [...jobs].sort((a, b) => (a.tier === b.tier ? a.company.localeCompare(b.company) : a.tier === "core" ? -1 : 1));
  const messages: { text: string; blocks: unknown[] }[] = [];
  for (let i = 0; i < sorted.length; i += MAX_PER_MESSAGE) {
    const chunk = sorted.slice(i, i + MAX_PER_MESSAGE);
    const core = chunk.filter((j) => j.tier === "core").length;
    const header = `${chunk.length} new internship${chunk.length === 1 ? "" : "s"}${core ? ` (${core} core)` : ""}`;
    const blocks: unknown[] = [{ type: "header", text: { type: "plain_text", text: header } }];
    // Slack caps section text at 3000 chars; ~5 lines per section keeps us well under.
    for (let k = 0; k < chunk.length; k += 5) {
      blocks.push({
        type: "section",
        text: { type: "mrkdwn", text: chunk.slice(k, k + 5).map(line).join("\n") },
      });
    }
    messages.push({ text: `${header}: ${chunk.map((j) => `${j.company} — ${j.title}`).join("; ")}`, blocks });
  }
  return messages;
}

export async function postToSlack(webhookUrl: string, jobs: MatchedJob[]): Promise<void> {
  for (const msg of buildMessages(jobs)) {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(msg),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`slack webhook ${res.status}: ${await res.text()}`);
  }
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
