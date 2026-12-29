import { afterEach, expect, it, vi } from "vitest";
import { HttpResponseError } from "./http.js";
import { postToSlack } from "./slack.js";
import { IncompleteSitemapScanError } from "./sources/eightfold-sitemap.js";
import { saveSnapshot } from "./snapshot.js";
import { saveState } from "./state.js";

const { fetchSitemap } = vi.hoisted(() => ({ fetchSitemap: vi.fn() }));

vi.mock("./companies.js", () => ({
  DIRECT_COMPANIES: ["Qualcomm"],
  sources: [{ name: "eightfold:qualcomm.com", fetch: fetchSitemap }],
}));
vi.mock("./companies-orie.js", () => ({ ORIE_DIRECT_COMPANIES: [], orieSources: [] }));
vi.mock("./snapshot.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("./snapshot.js")>(),
  saveSnapshot: vi.fn(),
}));
vi.mock("./slack.js", () => ({ postToSlack: vi.fn(), dmUser: vi.fn(), postText: vi.fn() }));
vi.mock("./state.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("./state.js")>(),
  loadState: async () => ({ seen: {} }),
  saveState: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("alerts on collected jobs without replacing the open snapshot when a sitemap scan is throttled", async () => {
  vi.stubEnv("DRY_RUN", "");
  vi.stubEnv("SLACK_WEBHOOK_URL", "https://example.com/webhook");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  const job = {
    id: "1",
    source: "eightfold",
    company: "Qualcomm",
    title: "Marketing Intern",
    url: "https://careers.qualcomm.com/careers/job/1-marketing-intern",
    postedAt: new Date().toISOString(),
  };
  fetchSitemap.mockRejectedValue(new IncompleteSitemapScanError(
    new HttpResponseError(429, "Too Many Requests", false, "https://careers.qualcomm.com/careers/job/1"),
    [job],
  ));

  await import("./index.js");
  await vi.waitFor(() => expect(saveState).toHaveBeenCalledOnce());
  expect(saveSnapshot).not.toHaveBeenCalled();
  expect(postToSlack).toHaveBeenCalledWith(
    "https://example.com/webhook",
    [expect.objectContaining(job)],
    process.env.SLACK_USER_ID,
  );
});
