# intern-radar

Polls ~330 employer career systems directly (Greenhouse, Lever, Ashby, Workday, Eightfold, plus
Apple/Google/Meta/Amazon/TikTok/Netflix) for Spring/Summer APM / APMM / PMM / GTM / growth
internships and saves every currently open match to `state/open.json`. Community lists (SimplifyJobs,
Jobright) are included only as a safety net. The optional Slack webhook is used only to alert when
at least half of all sources fail; routine listings are not posted.

## Run

```sh
pnpm install
DRY_RUN=1 VERBOSE=1 pnpm scan   # fetch + classify, don't write state
pnpm scan                       # real run: write state/open.json and state/seen.json
pnpm test && pnpm typecheck
```

Env: `SLACK_WEBHOOK_URL` (failure alerts only), `DRY_RUN=1`, `VERBOSE=1`, `ALLOW_NON_US=1`,
`COLD_START_HOURS` (default 72), `STATE_PATH` (default `state/seen.json`),
`OPEN_PATH` (default `state/open.json`). `DRY_RUN=1` only writes an open snapshot when `OPEN_PATH`
is explicitly set.

## Schedule

`.github/workflows/scan.yml` runs every 90 minutes on GitHub Actions (fits the private-repo free tier; also runs on every push to main) and
commits `state/seen.json` and `state/open.json` back. Set the optional `SLACK_WEBHOOK_URL` repository
secret for failure alerts. Trigger manually from the Actions tab (with `dry_run` to preview).

## Adding companies

Edit `src/companies.ts`. `scripts/probe.mts` and `scripts/probe-workday.mts` check which candidate
board slugs / Workday tenants actually respond.

## Filtering (`src/filter.ts`)

Title-first. Core = product marketing / product management / GTM / growth. Adjacent = marketing,
brand, comms, bizdev, strategy & ops, rev ops, community, product ops, MBA. Rejects UGC / creator /
ambassador / social-media-only / unpaid / SDR / engineering / quant / design roles, Fall/Winter
terms, stale cycles, and non-US locations.
