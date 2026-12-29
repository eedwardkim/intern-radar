import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dmUser, postToSlack } from "./slack.js";
import { saveState } from "./state.js";

const { fetchShared, fetchOrie } = vi.hoisted(() => ({ fetchShared: vi.fn(), fetchOrie: vi.fn() }));

vi.mock("./companies.js", () => ({ DIRECT_COMPANIES: [], sources: [{ name: "shared", fetch: fetchShared }] }));
vi.mock("./companies-orie.js", () => ({ ORIE_DIRECT_COMPANIES: [], orieSources: [{ name: "orie", fetch: fetchOrie }] }));
vi.mock("./snapshot.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("./snapshot.js")>(),
  saveSnapshot: vi.fn(),
}));
vi.mock("./slack.js", () => ({ postToSlack: vi.fn(), postToChannel: vi.fn(), dmUser: vi.fn(), postText: vi.fn() }));
vi.mock("./state.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("./state.js")>(),
  loadState: async () => ({ seen: {} }),
  saveState: vi.fn(),
}));

const job = (id: string, company: string, title: string) => ({
  id,
  source: "test",
  company,
  title,
  url: `https://example.com/${id}`,
  postedAt: new Date().toISOString(),
});
const marketing = job("1", "Google", "Marketing Intern");
const supplyChain = job("2", "Pfizer", "Supply Chain Intern");
const logistics = job("3", "FedEx", "Logistics Intern");

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubEnv("DRY_RUN", "");
  vi.stubEnv("SLACK_WEBHOOK_URL", "https://example.com/edward");
  vi.stubEnv("SLACK_USER_ID", "UEDWARD");
  vi.stubEnv("SLACK_WEBHOOK_URL_KAITLYN", "https://example.com/kaitlyn");
  vi.stubEnv("SLACK_BOT_TOKEN", "token");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  fetchShared.mockResolvedValue([marketing, supplyChain]);
  fetchOrie.mockResolvedValue([logistics]);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  process.exitCode = 0;
});

it("fetches shared sources once and filters, posts, DMs and saves per profile", async () => {
  await import("./index.js");
  await vi.waitFor(() => expect(saveState).toHaveBeenCalledTimes(2));

  expect(fetchShared).toHaveBeenCalledOnce();
  expect(fetchOrie).toHaveBeenCalledOnce();
  expect(vi.mocked(postToSlack).mock.calls.map(([url, jobs, user]) => [url, jobs.map((j) => j.id), user])).toEqual([
    ["https://example.com/edward", ["1"], "UEDWARD"],
    ["https://example.com/kaitlyn", ["2", "3"], "U0D0R3UV1TL"],
  ]);
  expect(vi.mocked(dmUser).mock.calls.map(([, user]) => user)).toEqual(["UEDWARD", "U0D0R3UV1TL"]);
  expect(vi.mocked(saveState).mock.calls.map(([, path]) => path)).toEqual(["state/seen.json", "state/kaitlyn-seen.json"]);
});

it("does not mark Kaitlyn's jobs seen when she has no delivery", async () => {
  vi.stubEnv("SLACK_WEBHOOK_URL_KAITLYN", "");
  vi.stubEnv("SLACK_BOT_TOKEN", "");
  await import("./index.js");
  await vi.waitFor(() => expect(console.error).toHaveBeenCalledWith(expect.stringContaining("no Slack delivery")));
  await vi.waitFor(() => expect(saveState).toHaveBeenCalled());

  expect(vi.mocked(saveState).mock.calls.map(([, path]) => path)).toEqual(["state/seen.json"]);
  expect(postToSlack).toHaveBeenCalledOnce();
});

it("still runs Kaitlyn's profile when Edward's post fails", async () => {
  vi.mocked(postToSlack).mockRejectedValueOnce(new Error("boom"));
  await import("./index.js");
  await vi.waitFor(() => expect(saveState).toHaveBeenCalledOnce());

  expect(vi.mocked(saveState).mock.calls[0]?.[1]).toBe("state/kaitlyn-seen.json");
  expect(process.exitCode).toBe(1);
});
