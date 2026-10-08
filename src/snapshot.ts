import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fingerprint, key } from "./state.js";
import type { MatchedJob } from "./types.js";

export interface OpenJob {
  key: string;
  fp: string;
  source: string;
  company: string;
  title: string;
  url: string;
  location?: string;
  postedAt?: string;
  tier: MatchedJob["tier"];
  reason: string;
  priority: boolean;
  firstSeen: string;
}

export interface OpenSnapshot {
  generatedAt: string;
  jobs: OpenJob[];
}

function isCommunitySource(source: string): boolean {
  return source === "simplify" || source === "jobright";
}

export function buildSnapshot(jobs: MatchedJob[], seen: Record<string, string>, now: Date): OpenSnapshot {
  const byFingerprint = new Map<string, MatchedJob>();
  for (const job of jobs) {
    const fp = fingerprint(job);
    const previous = byFingerprint.get(fp);
    if (!previous || (isCommunitySource(previous.source) && !isCommunitySource(job.source))) {
      byFingerprint.set(fp, job);
    }
  }

  return {
    generatedAt: now.toISOString(),
    jobs: [...byFingerprint.entries()]
      .map(([fp, job]) => {
        const k = key(job.source, job.id);
        return {
          key: k,
          fp,
          source: job.source,
          company: job.company,
          title: job.title,
          url: job.url,
          ...(job.location ? { location: job.location } : {}),
          ...(job.postedAt ? { postedAt: job.postedAt } : {}),
          tier: job.tier,
          reason: job.reason,
          priority: job.priority,
          firstSeen: seen[k] ?? seen[fp] ?? now.toISOString(),
        };
      })
      .sort((a, b) => a.key.localeCompare(b.key)),
  };
}

export async function saveSnapshot(snapshot: OpenSnapshot, path: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(snapshot) + "\n");
}
