import { afterEach, describe, expect, it, vi } from "vitest";
import { buildMessages, dmUser, postToChannel } from "./slack.js";
import type { MatchedJob } from "./types.js";

const job = (company: string, tier: MatchedJob["tier"], priority: boolean): MatchedJob => ({
  id: company,
  source: "test",
  company,
  title: `${company} internship`,
  url: `https://example.com/${company}`,
  location: "New York, NY",
  tier,
  priority,
  reason: priority ? "marketing" : tier === "adjacent" ? "product management" : "marketing",
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("buildMessages", () => {
  it("sorts priority first, tags it, and mentions the user only in priority chunks", () => {
    const priority = job("Google", "core", true);
    const adjacent = job("Ibotta", "adjacent", false);
    const core = job("Acme", "core", false);
    const [withPriority] = buildMessages([adjacent, core, priority], "U1");

    expect(withPriority?.text).toContain("<@U1> must-not-miss internship(s) below");
    expect(withPriority?.text.indexOf("Google")).toBeLessThan(withPriority?.text.indexOf("Acme") ?? 0);
    expect(JSON.stringify(withPriority?.blocks)).toContain("*[MUST APPLY]*");
    expect(withPriority?.blocks[0]).toMatchObject({
      type: "section",
      text: { text: "<@U1> must-not-miss internship(s) below" },
    });

    const [withoutPriority] = buildMessages([adjacent, core], "U1");
    expect(withoutPriority?.text).not.toContain("<@U1>");
    expect(JSON.stringify(withoutPriority?.blocks)).not.toContain("<@U1>");
  });

  it("dedupes matching URLs and keeps the direct-source listing", () => {
    const list = {
      ...job("TikTok", "adjacent", false),
      id: "list",
      source: "jobright",
      title: "Old title",
      url: "https://lifeattiktok.com/search/7669705525866383621?utm_source=list",
    };
    const direct = {
      ...job("TikTok", "core", true),
      id: "direct",
      source: "tiktok",
      title: "Current title",
      url: "https://lifeattiktok.com/search/7669705525866383621",
    };
    const [message] = buildMessages([list, direct], "U1");

    expect(message?.text).toContain("Current title");
    expect(message?.text).not.toContain("Old title");
  });
});

describe("dmUser", () => {
  it("posts an authenticated DM with the user and job", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }),
    );
    await dmUser("token", "U1", [job("Google", "core", true)]);

    expect(fetchSpy).toHaveBeenCalledWith(
      "https://slack.com/api/chat.postMessage",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer token" }),
      }),
    );
    const init = fetchSpy.mock.calls[0]?.[1];
    const body = JSON.parse(String(init?.body)) as { channel: string; text: string };
    expect(body.channel).toBe("U1");
    expect(body.text).toContain("<@U1> Must-not-miss internship(s) just opened:");
    expect(body.text).toContain("Google");
  });

  it("rejects Slack API errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: "x" }), { status: 200, headers: { "content-type": "application/json" } }),
    );
    await expect(dmUser("token", "U1", [job("Google", "core", true)])).rejects.toThrow("x");
  });
});

describe("postToChannel", () => {
  it("posts the job blocks to the channel with the mention", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: true })));
    await postToChannel("token", "C1", [job("Google", "core", true)], "U1");

    const body = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body)) as { channel: string; text: string; blocks: unknown };
    expect(body.channel).toBe("C1");
    expect(body.text).toContain("<@U1>");
    expect(JSON.stringify(body.blocks)).toContain("Google");
  });

  it("rejects Slack API errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: false, error: "not_in_channel" })));
    await expect(postToChannel("token", "C1", [job("Google", "core", true)])).rejects.toThrow("not_in_channel");
  });
});
