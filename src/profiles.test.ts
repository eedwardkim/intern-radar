import { afterEach, describe, expect, it, vi } from "vitest";
import { loadProfiles } from "./profiles.js";

const load = (env: NodeJS.ProcessEnv) => {
  const [edward, kaitlyn] = loadProfiles(env);
  return { edward: edward!, kaitlyn: kaitlyn! };
};

const spyFetch = () =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true })));

afterEach(() => {
  vi.restoreAllMocks();
});

describe("loadProfiles", () => {
  it("keeps Edward's state paths and gives Kaitlyn her own", () => {
    const { edward, kaitlyn } = load({});
    expect(edward).toMatchObject({ statePath: "state/seen.json", openPath: "state/open.json", delivery: undefined });
    expect(kaitlyn).toMatchObject({
      statePath: "state/kaitlyn-seen.json",
      openPath: "state/kaitlyn-open.json",
      userId: "U0D0R3UV1TL",
      requiresDelivery: true,
      delivery: undefined,
    });
  });

  it("shares Edward's sources with Kaitlyn and only adds to them for her", () => {
    const { edward, kaitlyn } = load({});
    expect(kaitlyn.sources.slice(0, edward.sources.length)).toEqual(edward.sources);
    const extras = kaitlyn.sources.slice(edward.sources.length).map((source) => source.name);
    expect(extras.length).toBeGreaterThan(0);
    expect(new Set(extras).size).toBe(extras.length);
    for (const name of extras) expect(edward.sources.map((source) => source.name)).not.toContain(name);
  });

  it("prefers Kaitlyn's webhook over the bot token", async () => {
    const fetchSpy = spyFetch();
    const { kaitlyn } = load({ SLACK_WEBHOOK_URL_KAITLYN: "https://example.com/k", SLACK_BOT_TOKEN: "token" });
    await kaitlyn.delivery!.alert("hi");
    expect(fetchSpy.mock.calls[0]?.[0]).toBe("https://example.com/k");
  });

  it.each([
    [undefined, "C0D0T581YSV"],
    ["C123", "C123"],
  ])("falls back to the bot token, channel override %s", async (override, channel) => {
    const fetchSpy = spyFetch();
    const { kaitlyn } = load({ SLACK_BOT_TOKEN: "token", SLACK_CHANNEL_ID_KAITLYN: override });
    await kaitlyn.delivery!.alert("hi");
    expect(fetchSpy.mock.calls[0]?.[0]).toBe("https://slack.com/api/chat.postMessage");
    expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body))).toEqual({ channel, text: "hi" });
  });
});
