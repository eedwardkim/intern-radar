export interface RawJob {
  /** Stable per-source identifier (used for dedupe together with `source`). */
  id: string;
  source: string;
  company: string;
  title: string;
  url: string;
  location?: string;
  /** ISO timestamp when known. */
  postedAt?: string;
  /** Plain-text description, when the API returns it cheaply. */
  description?: string;
  /** Greenhouse board token for fetching full job content. */
  greenhouseBoard?: string;
}

export interface Source {
  name: string;
  company?: string;
  fetch(): Promise<RawJob[]>;
}

export type Tier = "core" | "adjacent";

export interface MatchedJob extends RawJob {
  tier: Tier;
  priority: boolean;
  /** Which filter rule matched the title. */
  reason: string;
}
