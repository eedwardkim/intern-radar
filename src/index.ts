import { sources } from "./companies.js";
import { dedupeMatchedJobs, suppressListCopiesOfRejectedDirectJobs } from "./dedupe.js";
import { filterPriorityJobsByDescription } from "./descriptions.js";
import { classify } from "./filter.js";
import { dmUser, postText, postToSlack } from "./slack.js";
import { buildSnapshot, saveSnapshot } from "./snapshot.js";
import { IncompleteSitemapScanError } from "./sources/eightfold-sitemap.js";
import { fingerprint, key, loadState, saveState } from "./state.js";
import type { MatchedJob, RawJob } from "./types.js";

const DRY_RUN = process.env.DRY_RUN === "1";
const VERBOSE = process.env.VERBOSE === "1";
const ALLOW_NON_US = process.env.ALLOW_NON_US === "1";
/** On a cold state, only alert on jobs posted within this window so we don't dump the whole backlog. */
const COLD_START_HOURS = Number(process.env.COLD_START_HOURS ?? 72);
const WEBHOOK = process.env.SLACK_WEBHOOK_URL;
const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN;
const SLACK_USER_ID = process.env.SLACK_USER_ID;
const OPEN_PATH = process.env.OPEN_PATH ?? "state/open.json";
const FETCH_CONCURRENCY = 32;

async function fetchAll(): Promise<{ jobs: RawJob[]; failures: string[]; incompleteSitemap: boolean }> {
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
  let incompleteSitemap = false;
  results.forEach((r, i) => {
    const name = sources[i]?.name ?? String(i);
    if (r.status === "fulfilled") {
      jobs.push(...r.value);
      if (VERBOSE) console.log(`${name}: ${r.value.length}`);
    } else {
      if (r.reason instanceof IncompleteSitemapScanError) {
        jobs.push(...r.reason.jobs);
        incompleteSitemap = true;
      }
      failures.push(`${name}: ${(r.reason as Error).message}`);
    }
  });
  return { jobs, failures, incompleteSitemap };
}

async function main(): Promise<void> {
  const started = Date.now();
  const state = await loadState();
  const coldStart = Object.keys(state.seen).length === 0;
  const now = new Date();

  const { jobs, failures, incompleteSitemap } = await fetchAll();
  for (const f of failures) console.error(`source failed — ${f}`);

  const open: MatchedJob[] = [];
  const rejected = new Map<string, number>();
  let matched = 0;

  const candidates = suppressListCopiesOfRejectedDirectJobs(jobs, (job) =>
    classify(job, { now, allowNonUS: ALLOW_NON_US }),
  );
  for (const job of candidates) {
    const k = key(job.source, job.id);
    const verdict = classify(job, { now, allowNonUS: ALLOW_NON_US });
    if (!verdict.ok) {
      if (VERBOSE) rejected.set(verdict.why, (rejected.get(verdict.why) ?? 0) + 1);
      continue;
    }
    matched++;
    open.push(verdict.job);
  }

  const descriptions = await filterPriorityJobsByDescription(dedupeMatchedJobs(open));
  const currentJobs = descriptions.jobs;
  for (const { job, sentence } of descriptions.rejected) {
    console.log(
      `  [graduate-degree only (description)] ${job.company} — ${job.title}: ${sentence}`,
    );
  }
  if (VERBOSE && descriptions.fetchFailures > 0)
    console.error(`description fetch failed for ${descriptions.fetchFailures} priority jobs; keeping them`);
  const fresh: MatchedJob[] = [];
  for (const job of currentJobs) {
    const k = key(job.source, job.id);
    const fp = fingerprint(job);
    if (state.seen[k] || state.seen[fp]) continue;
    state.seen[k] = now.toISOString();
    state.seen[fp] = now.toISOString();

    if (coldStart) {
      const posted = job.postedAt ? Date.parse(job.postedAt) : NaN;
      if (Number.isNaN(posted) || now.getTime() - posted > COLD_START_HOURS * 3_600_000) continue;
    }
    fresh.push(job);
  }

  if (VERBOSE) {
    console.log("rejections:", Object.fromEntries([...rejected.entries()].sort((a, b) => b[1] - a[1])));
  }
  console.log(
    `${jobs.length} postings from ${sources.length - failures.length}/${sources.length} sources, ${matched} match, ${fresh.length} new${coldStart ? " (cold start)" : ""}, ${((Date.now() - started) / 1000).toFixed(1)}s`,
  );
  for (const j of fresh)
    console.log(
      `  [${j.priority ? "priority" : j.tier}] ${j.company} — ${j.title} ${j.location ? `(${j.location})` : ""} ${j.url}`,
    );

  if (!DRY_RUN && WEBHOOK && fresh.length > 0) await postToSlack(WEBHOOK, fresh, SLACK_USER_ID);
  const priority = fresh.filter((j) => j.priority);
  if (!DRY_RUN && priority.length > 0 && SLACK_BOT_TOKEN && SLACK_USER_ID) {
    try {
      await dmUser(SLACK_BOT_TOKEN, SLACK_USER_ID, priority);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`intern-radar: DM alert failed: ${message}`);
      if (WEBHOOK) await postText(WEBHOOK, `intern-radar: DM alert failed: ${message}`);
    }
  }

  if (!DRY_RUN && WEBHOOK && failures.length > 0 && failures.length >= sources.length / 2) {
    await postText(WEBHOOK, `intern-radar: ${failures.length}/${sources.length} sources failed this run:\n${failures.join("\n")}`);
  }

  if (!DRY_RUN || process.env.OPEN_PATH) {
    if (incompleteSitemap) {
      console.log("Keeping the previous open snapshot because a sitemap scan was throttled");
    } else {
      await saveSnapshot(buildSnapshot(currentJobs, state.seen, now), OPEN_PATH);
    }
  }
  state.lastRun = now.toISOString();
  if (!DRY_RUN) await saveState(state);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
