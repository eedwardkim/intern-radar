import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export interface State {
  /** `${source}:${id}` -> ISO timestamp first seen */
  seen: Record<string, string>;
  lastRun?: string;
}

export const STATE_PATH = process.env.STATE_PATH ?? "state/seen.json";

const RETENTION_DAYS = 120;

export async function loadState(path = STATE_PATH): Promise<State> {
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw) as Partial<State>;
    return { seen: parsed.seen ?? {}, lastRun: parsed.lastRun };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return { seen: {} };
    throw err;
  }
}

export async function saveState(state: State, path = STATE_PATH): Promise<void> {
  const cutoff = Date.now() - RETENTION_DAYS * 86_400_000;
  const seen = Object.fromEntries(
    Object.entries(state.seen)
      .filter(([, ts]) => Date.parse(ts) > cutoff)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify({ seen, lastRun: state.lastRun }, null, 0) + "\n");
}

export function key(source: string, id: string): string {
  return `${source}:${id}`;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(spring|summer|fall|winter)\b|\b20\d{2}\b/g, " ")
    .replace(/\b(inc|llc|corp|corporation|co|ltd|the)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Source-independent identity so the same posting seen via an ATS and a community list only alerts once. */
export function fingerprint(job: { company: string; title: string }): string {
  return `fp:${norm(job.company).split(" ")[0] ?? ""}|${norm(job.title)}`;
}
