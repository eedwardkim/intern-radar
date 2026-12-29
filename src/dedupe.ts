import { fingerprint } from "./state.js";
import { LIST_SOURCE_IDS } from "./sources/lists.js";
import { normalizeCompany } from "./priority.js";
import type { MatchedJob, RawJob } from "./types.js";

const JOB_ID_PARAMS = new Set(["gh_jid", "token"]);
const REJECTED_DIRECT_COPY_REASONS = new Set(["graduate-degree only", "new grad", "year-round", "non-US"]);

export function normalizeJobUrl(value: string): string {
  try {
    const url = new URL(value);
    const ids = [...url.searchParams.entries()]
      .filter(([name]) => JOB_ID_PARAMS.has(name.toLowerCase()))
      .map(([name, id]) => [name.toLowerCase(), id] as const)
      .sort(([aName, aId], [bName, bId]) => aName.localeCompare(bName) || aId.localeCompare(bId));
    url.hash = "";
    url.search = "";
    for (const [name, id] of ids) url.searchParams.append(name, id);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    return `${url.origin}${pathname}${url.search}`;
  } catch {
    return value.split("#", 1)[0]!.split("?", 1)[0]!;
  }
}

export function suppressListCopiesOfRejectedDirectJobs(
  jobs: RawJob[],
  classifyJob: (job: RawJob) => { ok: true } | { ok: false; why: string },
): RawJob[] {
  const rejectedDirectUrls = new Set<string>();
  for (const job of jobs) {
    if (LIST_SOURCE_IDS.has(job.source)) continue;
    const verdict = classifyJob(job);
    if (!verdict.ok && REJECTED_DIRECT_COPY_REASONS.has(verdict.why))
      rejectedDirectUrls.add(normalizeJobUrl(job.url));
  }
  return jobs.filter(
    (job) => !LIST_SOURCE_IDS.has(job.source) || !rejectedDirectUrls.has(normalizeJobUrl(job.url)),
  );
}

function preferSource(existing: MatchedJob, candidate: MatchedJob): MatchedJob {
  return LIST_SOURCE_IDS.has(existing.source) && !LIST_SOURCE_IDS.has(candidate.source) ? candidate : existing;
}

function longestUrlId(url: string): string | undefined {
  return url.match(/\d{6,}/g)?.sort((a, b) => b.length - a.length)[0];
}

function companyTitleIdentity(job: MatchedJob): string {
  const title = job.title
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b20\d{2}\b|\b(?:summer|spring|fall|winter)\b|\bmultiple teams\b/gi, " ")
    .replace(/\bu\.s\.?(?=\W|$)|\bus\b/gi, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return `company:${normalizeCompany(job.company)}|title:${title}`;
}

function distinctDirectJobIds(a: MatchedJob, b: MatchedJob): boolean {
  if (normalizeCompany(a.company) !== normalizeCompany(b.company)) return false;
  const aUrlId = longestUrlId(a.url);
  const bUrlId = longestUrlId(b.url);
  return (aUrlId !== undefined && bUrlId !== undefined && aUrlId !== bUrlId) ||
    (a.source === b.source && a.id !== b.id);
}

function nvidiaPosting(job: MatchedJob): { slug: string; requisition: string } | undefined {
  if (!URL.canParse(job.url)) return;
  const url = new URL(job.url);
  const path = url.pathname.toLowerCase().replace(/\/+$/, "");
  if (url.hostname === "nvidia.wd5.myworkdayjobs.com") {
    const match = /^\/(?:en-us\/)?nvidiaexternalcareersite\/job\/([a-z0-9-]+)\/([a-z0-9-]+)_(jr\d+)$/.exec(path);
    if (match) return { slug: `${match[2]}-${match[1]}`.replace(/-+/g, "-"), requisition: match[3]! };
  }
  if (url.hostname === "jobs.nvidia.com") {
    const match = /^\/careers\/job\/(\d+)-([a-z0-9-]+)$/.exec(path);
    if (match) return { slug: match[2]!.replace(/-+/g, "-"), requisition: match[1]! };
  }
}

export function dedupeMatchedJobs(
  jobs: MatchedJob[],
  onExactDuplicate?: (kept: MatchedJob, duplicate: MatchedJob) => void,
): MatchedJob[] {
  const parents = jobs.map((_, index) => index);
  const selected = [...jobs];
  const byIdentity = new Map<string, number>();
  const byFingerprint = new Map<string, number[]>();
  const byCompanyTitle = new Map<string, number[]>();
  const nvidiaRequisitionsBySlug = new Map<string, Map<string, number>>();
  const root = (index: number): number => {
    if (parents[index] !== index) parents[index] = root(parents[index]!);
    return parents[index]!;
  };
  const merge = (a: number, b: number): void => {
    const aRoot = root(a);
    const bRoot = root(b);
    if (aRoot === bRoot) return;
    const winner = Math.min(aRoot, bRoot);
    const other = Math.max(aRoot, bRoot);
    selected[winner] = preferSource(selected[winner]!, selected[other]!);
    parents[other] = winner;
  };

  for (const [index, job] of jobs.entries()) {
    const company = normalizeCompany(job.company);
    const isNvidia = company === "nvidia";
    const posting = isNvidia ? nvidiaPosting(job) : undefined;
    if (posting) {
      const requisitions = nvidiaRequisitionsBySlug.get(posting.slug) ?? new Map<string, number>();
      requisitions.set(posting.requisition, index);
      nvidiaRequisitionsBySlug.set(posting.slug, requisitions);
    }

    const identities = [`url:${normalizeJobUrl(job.url)}`];
    const urlId = isNvidia ? posting?.requisition : longestUrlId(job.url);
    if (urlId) identities.push(`jobid:${company}|${urlId}`);
    for (const identity of identities) {
      const previous = byIdentity.get(identity);
      if (previous !== undefined) merge(index, previous);
      byIdentity.set(identity, index);
    }
  }

  for (const requisitions of nvidiaRequisitionsBySlug.values()) {
    if (requisitions.size !== 2) continue;
    const workday = [...requisitions].find(([id]) => id.startsWith("jr"));
    const eightfold = [...requisitions].find(([id]) => !id.startsWith("jr"));
    if (
      workday && eightfold &&
      LIST_SOURCE_IDS.has(selected[root(workday[1])]!.source) &&
      !LIST_SOURCE_IDS.has(selected[root(eightfold[1])]!.source)
    ) merge(workday[1], eightfold[1]);
  }

  if (onExactDuplicate) {
    for (const [index, job] of jobs.entries()) {
      const kept = selected[root(index)]!;
      if (kept !== job) onExactDuplicate(kept, job);
    }
  }

  const mergeByTitle = (a: number, b: number): void => {
    const aJob = selected[root(a)]!;
    const bJob = selected[root(b)]!;
    if (!LIST_SOURCE_IDS.has(aJob.source) && !LIST_SOURCE_IDS.has(bJob.source) && distinctDirectJobIds(aJob, bJob)) return;
    merge(a, b);
  };

  for (const [index, job] of jobs.entries()) {
    const company = normalizeCompany(job.company);
    if (company === "nvidia") continue;

    const fp = fingerprint(job);
    const fingerprintMatches = byFingerprint.get(fp) ?? [];
    for (const previous of fingerprintMatches) {
      const other = jobs[previous]!;
      const listMatch = LIST_SOURCE_IDS.has(job.source) || LIST_SOURCE_IDS.has(other.source);
      const sameCompany = company === normalizeCompany(other.company);
      if (listMatch || (sameCompany && !distinctDirectJobIds(job, other))) mergeByTitle(index, previous);
    }
    fingerprintMatches.push(index);
    byFingerprint.set(fp, fingerprintMatches);

    const titleKey = companyTitleIdentity(job);
    const titleMatches = byCompanyTitle.get(titleKey) ?? [];
    for (const previous of titleMatches) {
      if (LIST_SOURCE_IDS.has(job.source) || LIST_SOURCE_IDS.has(jobs[previous]!.source)) mergeByTitle(index, previous);
    }
    titleMatches.push(index);
    byCompanyTitle.set(titleKey, titleMatches);
  }

  return selected.filter((job, index) => root(index) === index);
}
