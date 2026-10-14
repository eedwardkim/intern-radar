const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36";

const RETRIES = 3;

/** Max in-flight requests per second-level domain (myworkdayjobs.com rate-limits per client). */
const PER_DOMAIN_LIMIT = 6;
const inflight = new Map<string, { active: number; queue: (() => void)[] }>();

function domainOf(url: string): string {
  return new URL(url).hostname.split(".").slice(-2).join(".");
}

async function withDomainSlot<T>(url: string, fn: () => Promise<T>): Promise<T> {
  const d = domainOf(url);
  let slot = inflight.get(d);
  if (!slot) inflight.set(d, (slot = { active: 0, queue: [] }));
  if (slot.active >= PER_DOMAIN_LIMIT) await new Promise<void>((r) => slot!.queue.push(r));
  slot.active++;
  try {
    return await fn();
  } finally {
    slot.active--;
    slot.queue.shift()?.();
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchOk(url: string, init: RequestInit, accept?: string, timeoutMs = 20_000): Promise<Response> {
  return withDomainSlot(url, async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= RETRIES; attempt++) {
      let res: Response | undefined;
      try {
        res = await fetch(url, {
          ...init,
          headers: { ...(accept ? { accept } : {}), "user-agent": UA, ...(init.headers ?? {}) },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (err) {
        lastErr = err;
      }
      if (res?.ok) return res;
      if (res) {
        lastErr = new Error(`${res.status} ${res.statusText} for ${url}`);
        if (res.status !== 429 && res.status < 500) throw lastErr;
      }
      if (attempt < RETRIES) {
        const retryAfter = Number(res?.headers.get("retry-after"));
        await sleep(retryAfter > 0 ? retryAfter * 1000 : 1500 * 2 ** attempt + Math.random() * 500);
      }
    }
    throw lastErr;
  });
}

export async function getJson<T>(url: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<T> {
  const res = await fetchOk(url, init, "application/json", timeoutMs);
  return (await res.json()) as T;
}

export async function postJson<T>(url: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
  return getJson<T>(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

export async function getText(url: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<string> {
  const res = await fetchOk(url, init, undefined, timeoutMs);
  return res.text();
}
