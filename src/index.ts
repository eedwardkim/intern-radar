import { sources } from "./companies.js";
import { classify } from "./filter.js";
import { postText, postToSlack } from "./slack.js";
import { fingerprint, key, loadState, saveState } from "./state.js";
import type { MatchedJob, RawJob } from "./types.js";

const DRY_RUN = process.env.DRY_RUN === "1";
const VERBOSE = process.env.VERBOSE === "1";
const ALLOW_NON_US = process.env.ALLOW_NON_US === "1";
/** On a cold state, only alert on jobs posted within this window so we don't dump the whole backlog. */
const COLD_START_HOURS = Number(process.env.COLD_START_HOURS ?? 72);
const WEBHOOK = process.env.SLACK_WEBHOOK_URL;
const FETCH_CONCURRENCY = 32;

async function fetchAll(): Promise<{ jobs: RawJob[]; failures: string[] }> {
  const results: PromiseSettledResult<RawJob[]>[] = new Array(sources.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: FETCH_CONCURRENCY }, async () => {
      while (next < sources.length) {
        const i = next++;
        results[i] = await sources[i]!.fetch().then(
          (value) => ({ status: "fulfilled", value }),
          (reason: unknown) => ({ status: "rejected", reason }),
        );
      }
    }),
  );
  const jobs: RawJob[] = [];
  const failures: string[] = [];
  results.forEach((r, i) => {
    const name = sources[i]?.name ?? String(i);
    if (r.status === "fulfilled") {
      jobs.push(...r.value);
      if (VERBOSE) console.log(`${name}: ${r.value.length}`);
    } else {
      failures.push(`${name}: ${(r.reason as Error).message}`);
    }
  });
  return { jobs, failures };
}

async function main(): Promise<void> {
  const started = Date.now();
  const state = await loadState();
  const coldStart = Object.keys(state.seen).length === 0;
  const now = new Date();

  const { jobs, failures } = await fetchAll();
  for (const f of failures) console.error(`source failed — ${f}`);

  const fresh: MatchedJob[] = [];
  const rejected = new Map<string, number>();
  let matched = 0;

  for (const job of jobs) {
    const k = key(job.source, job.id);
    const verdict = classify(job, { now, allowNonUS: ALLOW_NON_US });
    if (!verdict.ok) {
      if (VERBOSE) rejected.set(verdict.why, (rejected.get(verdict.why) ?? 0) + 1);
      continue;
    }
    matched++;
    const fp = fingerprint(job);
    if (state.seen[k] || state.seen[fp]) continue;
    state.seen[k] = now.toISOString();
    state.seen[fp] = now.toISOString();

    if (coldStart) {
      const posted = job.postedAt ? Date.parse(job.postedAt) : NaN;
      if (Number.isNaN(posted) || now.getTime() - posted > COLD_START_HOURS * 3_600_000) continue;
    }
    fresh.push(verdict.job);
  }

  if (VERBOSE) {
    console.log("rejections:", Object.fromEntries([...rejected.entries()].sort((a, b) => b[1] - a[1])));
  }
  console.log(
    `${jobs.length} postings from ${sources.length - failures.length}/${sources.length} sources, ${matched} match, ${fresh.length} new${coldStart ? " (cold start)" : ""}, ${((Date.now() - started) / 1000).toFixed(1)}s`,
  );
  for (const j of fresh) console.log(`  [${j.tier}] ${j.company} — ${j.title} ${j.location ? `(${j.location})` : ""} ${j.url}`);

  if (fresh.length > 0 && !DRY_RUN) {
    if (!WEBHOOK) throw new Error("SLACK_WEBHOOK_URL is not set");
    await postToSlack(WEBHOOK, fresh);
  } else if (fresh.length === 0 && !DRY_RUN && WEBHOOK) {
    await postText(WEBHOOK, `didn't find anything new (${jobs.length} postings checked across ${sources.length - failures.length} boards)`);
  }
  if (!DRY_RUN && WEBHOOK && failures.length > 0 && failures.length >= sources.length / 2) {
    await postText(WEBHOOK, `intern-radar: ${failures.length}/${sources.length} sources failed this run:\n${failures.join("\n")}`);
  }

  state.lastRun = now.toISOString();
  if (!DRY_RUN) await saveState(state);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
