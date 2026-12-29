# intern-radar

Polls ~330 employer career systems directly (Greenhouse, Lever, Ashby, Workday, Eightfold, plus
Apple/Google/Meta/Amazon/TikTok/Netflix) for Spring/Summer and Fall 2027 APM / APMM / PMM / GTM /
growth internships and saves every currently open match to `state/open.json`. Community lists (SimplifyJobs,
Jobright) are included only as a safety net. Fresh matches are posted to the `#intern` Slack channel;
must-not-miss roles at top-tier companies also @mention the user in the channel and are sent by DM.

## Run

```sh
pnpm install
DRY_RUN=1 VERBOSE=1 pnpm scan   # fetch + classify, don't write state
pnpm scan                       # real run: write state/open.json and state/seen.json
pnpm test && pnpm typecheck
```

Env: `SLACK_WEBHOOK_URL` (channel posts and failure alerts), `SLACK_BOT_TOKEN`, `SLACK_USER_ID`,
`DRY_RUN=1`, `VERBOSE=1`, `ALLOW_NON_US=1`,
`COLD_START_HOURS` (default 72), `STATE_PATH` (default `state/seen.json`),
`OPEN_PATH` (default `state/open.json`). `DRY_RUN=1` only writes an open snapshot when `OPEN_PATH`
is explicitly set.

Set the repository secret `SLACK_BOT_TOKEN` for must-not-miss direct messages. The bot token needs
`chat:write` and `im:write` scopes. Without it, fresh channel posts (including the `#intern`
@mention for priority roles) still fire, but no DM is sent.

## Profiles

Each run scans once per profile (`src/profiles.ts`), fetching shared sources only once. The sections
above and below describe Edward's profile. Kaitlyn's adds operations research / supply chain /
industrial engineering roles (`src/orie.ts`, extra sources in `src/companies-orie.ts`), rejects
finance, and keeps its own `state/kaitlyn-seen.json` and `state/kaitlyn-open.json`.

Her posts use `SLACK_WEBHOOK_URL_KAITLYN`, or else `SLACK_BOT_TOKEN` posting to
`SLACK_CHANNEL_ID_KAITLYN` (default `C0D0T581YSV`; invite the bot there). With neither, nothing is
posted and her seen state is not saved. `SLACK_USER_ID_KAITLYN`, `STATE_PATH_KAITLYN` and
`OPEN_PATH_KAITLYN` override the defaults.

## Schedule

`.github/workflows/scan.yml` runs every 90 minutes on GitHub Actions (fits the private-repo free tier; also runs on every push to main) and
commits `state/seen.json` and `state/open.json` back. Set the `SLACK_WEBHOOK_URL` repository secret
for channel posts and failure alerts. Trigger manually from the Actions tab (with `dry_run` to preview).

## Adding companies

Edit `src/companies.ts`. `scripts/probe.mts` and `scripts/probe-workday.mts` check which candidate
board slugs / Workday tenants actually respond.

## Filtering (`src/filter.ts`)

Title-first. Core = product marketing / product management / GTM / growth. Adjacent = marketing,
brand, comms, bizdev, strategy & ops, rev ops, community, and product ops. Rejects new-grad and
graduate-degree-only roles, UGC / creator / ambassador / social-media-only / unpaid / SDR /
engineering / quant / design roles, Fall/Winter terms, stale cycles, and non-US locations.
