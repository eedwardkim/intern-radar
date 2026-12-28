import { afterEach, describe, expect, it, vi } from "vitest";
import { getText } from "./http.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("HTTP retry handling", () => {
  it("does not retry a bot challenge", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, {
      status: 429,
      headers: { "cf-mitigated": "challenge" },
    }));
    vi.stubGlobal("fetch", fetch);

    await expect(getText("https://example.com/jobs")).rejects.toThrow("bot challenge");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("honors HTTP-date Retry-After before retrying an ordinary rate limit", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T00:00:00Z"));
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(null, {
        status: 429,
        headers: { "retry-after": "Tue, 22 Dec 2026 00:00:03 GMT" },
      }))
      .mockResolvedValueOnce(new Response("jobs"));
    vi.stubGlobal("fetch", fetch);

    const result = getText("https://example.com/jobs");
    await vi.advanceTimersByTimeAsync(2_999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe("jobs");
  });

  it("does not retry when the requested wait exceeds the retry budget", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, {
      status: 429,
      headers: { "retry-after": "120" },
    }));
    vi.stubGlobal("fetch", fetch);

    await expect(getText("https://example.com/jobs")).rejects.toThrow("429");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
