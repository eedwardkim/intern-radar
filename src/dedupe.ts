import { fingerprint } from "./state.js";
import { LIST_SOURCE_IDS } from "./sources/lists.js";
import type { MatchedJob } from "./types.js";

const JOB_ID_PARAMS = new Set(["gh_jid", "token"]);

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

function preferSource(existing: MatchedJob, candidate: MatchedJob): MatchedJob {
  return LIST_SOURCE_IDS.has(existing.source) && !LIST_SOURCE_IDS.has(candidate.source) ? candidate : existing;
}

export function dedupeMatchedJobs(jobs: MatchedJob[]): MatchedJob[] {
  const parents: number[] = [];
  const selected: (MatchedJob | undefined)[] = [];
  const byIdentity = new Map<string, number>();
  const root = (index: number): number => {
    if (parents[index] !== index) parents[index] = root(parents[index]!);
    return parents[index]!;
  };

  for (const job of jobs) {
    const identities = [`fingerprint:${fingerprint(job)}`, `url:${normalizeJobUrl(job.url)}`];
    const roots = [...new Set(identities.map((identity) => byIdentity.get(identity)).filter((i) => i !== undefined).map(root))];
    if (roots.length === 0) {
      const index = parents.length;
      parents.push(index);
      selected.push(job);
      for (const identity of identities) byIdentity.set(identity, index);
      continue;
    }

    const winner = Math.min(...roots);
    let chosen = preferSource(selected[winner]!, job);
    for (const other of roots) {
      if (other === winner) continue;
      chosen = preferSource(chosen, selected[other]!);
      parents[other] = winner;
    }
    selected[winner] = chosen;
    for (const identity of identities) byIdentity.set(identity, winner);
  }

  return selected.filter((job, index): job is MatchedJob => job !== undefined && parents[index] === index);
}
