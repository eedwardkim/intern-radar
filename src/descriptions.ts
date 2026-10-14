import { getJson, getText } from "./http.js";
import type { MatchedJob } from "./types.js";

const DESCRIPTION_TIMEOUT_MS = 15_000;
const DESCRIPTION_CONCURRENCY = 5;
const GRADUATE_REQUIREMENT_RE =
  /\bcurrently enrolled in (?:an? )?(?:mba|ph\.?d\.?|master'?s)\b|\bpursuing an? (?:mba|ph\.?d\.?)\b|\benrolled in an? (?:mba|ph\.?d\.?|master'?s) program\b/i;
const CURRENT_GRADUATE_STUDENT_RE =
  /\bcurrent (?:mba|ph\.?d\.?|master'?s) (?:student|candidate)s?\b/i;
const UNDERGRADUATE_REQUIREMENT_RE = /\bbachelor'?s|undergraduate/i;

export interface DescriptionRejection {
  job: MatchedJob;
  sentence: string;
}

export interface DescriptionFilterResult {
  jobs: MatchedJob[];
  rejected: DescriptionRejection[];
  fetchFailures: number;
}

function stripHtml(value: string): string {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/?(?:p|li|h[1-6]|div|section|br|ul|ol)\b[^>]*>/gi, ". ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sentenceContaining(text: string, index: number): string {
  const prefix = text.slice(0, index);
  const start = Math.max(prefix.lastIndexOf("."), prefix.lastIndexOf("!"), prefix.lastIndexOf("?")) + 1;
  const suffix = text.slice(index);
  const punctuation = suffix.search(/[.!?](?:\s|$)/);
  const end = punctuation < 0 ? text.length : index + punctuation + 1;
  return text
    .slice(start, end)
    .trim()
    .replace(/\s+([.!?])/g, "$1")
    .replace(/[.!?]+$/, (marks) => marks[0]!);
}

export function graduateOnlyRequirementSentence(description: string): string | undefined {
  const text = stripHtml(description);
  if (UNDERGRADUATE_REQUIREMENT_RE.test(text)) return undefined;
  const match = GRADUATE_REQUIREMENT_RE.exec(text) ?? CURRENT_GRADUATE_STUDENT_RE.exec(text);
  return match ? sentenceContaining(text, match.index) : undefined;
}

export function isGraduateOnlyDescription(description: string): boolean {
  return graduateOnlyRequirementSentence(description) !== undefined;
}

function greenhouseContentUrl(job: MatchedJob): string | undefined {
  let board = job.greenhouseBoard;
  try {
    const url = new URL(job.url);
    if (!board && (url.hostname.toLowerCase() === "greenhouse.io" || url.hostname.toLowerCase().endsWith(".greenhouse.io"))) {
      const segments = url.pathname.split("/").filter(Boolean);
      const jobsIndex = segments.indexOf("jobs");
      board = jobsIndex > 0 ? segments[jobsIndex - 1] : undefined;
    }
  } catch {
    return undefined;
  }
  if (!board) return undefined;
  return `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${encodeURIComponent(job.id)}?content=true`;
}

async function fetchDescription(job: MatchedJob): Promise<string> {
  const greenhouseUrl = greenhouseContentUrl(job);
  if (greenhouseUrl) {
    const response = await getJson<{ content?: string }>(greenhouseUrl, {}, DESCRIPTION_TIMEOUT_MS);
    return response.content ?? "";
  }
  return getText(job.url, {}, DESCRIPTION_TIMEOUT_MS);
}

export async function filterPriorityJobsByDescription(jobs: MatchedJob[]): Promise<DescriptionFilterResult> {
  const outcomes: Array<{ job: MatchedJob; sentence?: string; fetchFailed?: boolean }> = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(DESCRIPTION_CONCURRENCY, jobs.length) }, async () => {
      while (next < jobs.length) {
        const index = next++;
        const job = jobs[index]!;
        if (!job.priority) {
          outcomes[index] = { job };
          continue;
        }
        try {
          const sentence = graduateOnlyRequirementSentence(await fetchDescription(job));
          outcomes[index] = { job, ...(sentence ? { sentence } : {}) };
        } catch {
          outcomes[index] = { job, fetchFailed: true };
        }
      }
    }),
  );

  const rejected = outcomes.flatMap((outcome) =>
    outcome.sentence ? [{ job: outcome.job, sentence: outcome.sentence }] : [],
  );
  return {
    jobs: outcomes.filter((outcome) => !outcome.sentence).map((outcome) => outcome.job),
    rejected,
    fetchFailures: outcomes.filter((outcome) => outcome.fetchFailed).length,
  };
}
