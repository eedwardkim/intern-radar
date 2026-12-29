import { dedupeMatchedJobs, suppressListCopiesOfRejectedDirectJobs } from "./dedupe.js";
import { filterPriorityJobsByDescription } from "./descriptions.js";
import { loadProfiles, type Profile } from "./profiles.js";
import { dmUser } from "./slack.js";
import { buildSnapshot, saveSnapshot } from "./snapshot.js";
import { IncompleteSitemapScanError } from "./sources/eightfold-sitemap.js";
import { fingerprint, key, loadState, saveState } from "./state.js";
import type { MatchedJob, RawJob, Source } from "./types.js";

const DRY_RUN = process.env.DRY_RUN === "1";
const VERBOSE = process.env.VERBOSE === "1";
const ALLOW_NON_US = process.env.ALLOW_NON_US === "1";
/** On a cold state, only alert on jobs posted within this window so we don't dump the whole backlog. */
const COLD_START_HOURS = Number(process.env.COLD_START_HOURS ?? 72);
const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN;
const FETCH_CONCURRENCY = 32;

/** Profiles share sources, so each one is fetched at most once per run. */
const fetched = new Map<Source, PromiseSettledResult<RawJob[]>>();

async function fetchAll(sources: Source[]): Promise<{ jobs: RawJob[]; failures: string[]; incompleteSitemap: boolean }> {
  const pending = sources.filter((source) => !fetched.has(source));
  let next = 0;
  await Promise.all(
    Array.from({ length: FETCH_CONCURRENCY }, async () => {
      while (next < pending.length) {
        const source = pending[next++]!;
        const result: PromiseSettledResult<RawJob[]> = await source.fetch().then(
          (value) => ({ status: "fulfilled", value }),
          (reason: unknown) => ({ status: "rejected", reason }),
        );
        fetched.set(source, result);
        if (result.status === "rejected")
          console.error(`source failed — ${source.name}: ${(result.reason as Error).message}`);
        else if (VERBOSE) console.log(`${source.name}: ${result.value.length}`);
      }
    }),
  );
  const jobs: RawJob[] = [];
  const failures: string[] = [];
  let incompleteSitemap = false;
  for (const source of sources) {
    const r = fetched.get(source)!;
    if (r.status === "fulfilled") {
      jobs.push(...r.value);
    } else {
      if (r.reason instanceof IncompleteSitemapScanError) {
        jobs.push(...r.reason.jobs);
        incompleteSitemap = true;
      }
      failures.push(`${source.name}: ${(r.reason as Error).message}`);
    }
  }
  return { jobs, failures, incompleteSitemap };
}

async function scan(profile: Profile): Promise<void> {
  const { sources, classify, delivery, userId } = profile;
  const log = (message: string) => console.log(`[${profile.id}] ${message}`);
  const started = Date.now();
  const state = await loadState(profile.statePath);
  const coldStart = Object.keys(state.seen).length === 0;
  const now = new Date();

  const { jobs, failures, incompleteSitemap } = await fetchAll(sources);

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

  const previouslySeen = new Map<MatchedJob, string>();
  const deduped = dedupeMatchedJobs(open, (kept, duplicate) => {
    const seenAt = state.seen[key(duplicate.source, duplicate.id)] ?? state.seen[fingerprint(duplicate)];
    const knownAt = previouslySeen.get(kept);
    if (seenAt && (!knownAt || seenAt < knownAt)) previouslySeen.set(kept, seenAt);
  });
  const descriptions = await filterPriorityJobsByDescription(deduped);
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
    const seenAt = previouslySeen.get(job);
    state.seen[k] = seenAt ?? now.toISOString();
    state.seen[fp] = state.seen[k]!;
    if (seenAt) continue;

    if (coldStart) {
      const posted = job.postedAt ? Date.parse(job.postedAt) : NaN;
      if (Number.isNaN(posted) || now.getTime() - posted > COLD_START_HOURS * 3_600_000) continue;
    }
    fresh.push(job);
  }

  if (VERBOSE) {
    console.log(`[${profile.id}] rejections:`, Object.fromEntries([...rejected.entries()].sort((a, b) => b[1] - a[1])));
  }
  log(
    `${jobs.length} postings from ${sources.length - failures.length}/${sources.length} sources, ${matched} match, ${fresh.length} new${coldStart ? " (cold start)" : ""}, ${((Date.now() - started) / 1000).toFixed(1)}s`,
  );
  for (const j of fresh)
    console.log(
      `  [${j.priority ? "priority" : j.tier}] ${j.company} — ${j.title} ${j.location ? `(${j.location})` : ""} ${j.url}`,
    );

  const undeliverable = !delivery && profile.requiresDelivery;
  if (undeliverable) console.error(`[${profile.id}] no Slack delivery configured; not posting or saving seen state`);

  if (!DRY_RUN && delivery && fresh.length > 0) await delivery.post(fresh);
  const priority = fresh.filter((j) => j.priority);
  if (!DRY_RUN && priority.length > 0 && SLACK_BOT_TOKEN && userId) {
    try {
      await dmUser(SLACK_BOT_TOKEN, userId, priority);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`intern-radar: DM alert failed: ${message}`);
      if (delivery) await delivery.alert(`intern-radar: DM alert failed: ${message}`);
    }
  }

  if (!DRY_RUN && delivery && failures.length > 0 && failures.length >= sources.length / 2) {
    await delivery.alert(`intern-radar: ${failures.length}/${sources.length} sources failed this run:\n${failures.join("\n")}`);
  }

  if (!DRY_RUN || profile.openPathIsExplicit) {
    if (incompleteSitemap) {
      log("Keeping the previous open snapshot because a sitemap scan was throttled");
    } else {
      await saveSnapshot(buildSnapshot(currentJobs, state.seen, now), profile.openPath);
    }
  }
  state.lastRun = now.toISOString();
  if (!DRY_RUN && !undeliverable) await saveState(state, profile.statePath);
}

async function main(): Promise<void> {
  // One profile failing (e.g. a Slack error) must not stop the others from posting and saving state.
  for (const profile of loadProfiles()) {
    try {
      await scan(profile);
    } catch (err) {
      console.error(`[${profile.id}] scan failed:`, err);
      process.exitCode = 1;
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
