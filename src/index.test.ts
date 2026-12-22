import { afterEach, expect, it, vi } from "vitest";
import { HttpResponseError } from "./http.js";
import { IncompleteSitemapScanError } from "./sources/eightfold-sitemap.js";
import { saveSnapshot } from "./snapshot.js";
import { saveState } from "./state.js";

const { fetchSitemap } = vi.hoisted(() => ({ fetchSitemap: vi.fn() }));

vi.mock("./companies.js", () => ({
  DIRECT_COMPANIES: ["Qualcomm"],
  sources: [{ name: "eightfold:qualcomm.com", fetch: fetchSitemap }],
}));
vi.mock("./snapshot.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("./snapshot.js")>(),
  saveSnapshot: vi.fn(),
}));
vi.mock("./state.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("./state.js")>(),
  loadState: async () => ({ seen: {} }),
  saveState: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("keeps the previous open snapshot while still saving scan state when a sitemap scan is throttled", async () => {
  vi.stubEnv("DRY_RUN", "");
  vi.stubEnv("SLACK_WEBHOOK_URL", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  fetchSitemap.mockRejectedValue(new IncompleteSitemapScanError(
    new HttpResponseError(429, "Too Many Requests", false, "https://careers.qualcomm.com/careers/job/1"),
  ));

  await import("./index.js");
  await vi.waitFor(() => expect(saveState).toHaveBeenCalledOnce());
  expect(saveSnapshot).not.toHaveBeenCalled();
});
