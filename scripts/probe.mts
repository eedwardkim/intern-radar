// Probe candidate ATS boards and print the ones that respond. Usage: npx tsx scripts/probe.mts
const GH = `abnormalsecurity airtable alchemy amplitude anduril applovin asana attentive benchling bill bird blend block boxinc
  calendly canva carbon chainalysis chainlink cerebras cityblock clari clearco cohesity commure confluent coupa credit-karma cribl
  crowdstrike crusoe dataiku datadog deel deliveroo docusign doximity dremio elastic etsy eventbrite evernorth expa fastly fivetran
  flock-safety front glean gitlab gong grammarly groq guild hashicorp hims-hers hover hopper hudl ibotta ironclad kalshi klaviyo
  lattice lending-club lucid mercury mixpanel modernhealth mongodb motive navan netlify newfront nextdoor niantic nutanix okta
  one-medical opendoor oscar pagerduty patreon peloton persona planetlabs plaid quora quantumscape relativity retool rippling
  rivian robinhood rubrik sentry servicetitan shield-ai sofi sonder splunk square strava snowflake substack sumologic
  supercell thumbtack toast turo twilio udemy unity upstart vanta verkada vercel wealthfront webflow whatnot wiz workato
  yelp zillow zip zoom zscaler zocdoc 1password abridge airtable anyscale applied-intuition aurora benchling
  cerebras chan-zuckerberg-initiative dbtlabs descript figmainc hex hugging-face imbue inflection lambda mistral
  modal moonvalley pika scale together-ai weights-biases arize baseten braintrust cognition deepgram fireworks
  generalmotors lucidmotors nikeinc pelotoninteractive brave coursera chegg course-hero handshake khan-academy
  udacity guru masterclass headspace calm noom sweetgreen allbirds warby-parker glossier bombas rothys everlane
  nerdwallet creditkarma marqeta bolt melio mercury ridgeline point72 citadel jumptrading twosigma
  hashicorp vmware nutanix pure-storage netapp arista juniper marvell amd qualcomm micron broadcom
  intuit autodesk workday servicenow salesforce oracle paypal ebay visa mastercard blockinc squareup
  uber lyft doordash instacart airbnb pinterest snap snapinc reddit discord roblox nextdoor
  tesla spacex anduril palantir scale openai anthropic cohere adept character characterai
  atlassian asana notion figma canva miro loom zoom slack dropbox box docusign hubspot mailchimp
  shopify squarespace wix godaddy gopuff gorillas faire whatnot poshmark thredup stockx goat
  chime sofi affirm klarna afterpay marqeta plaid stripe adyen checkout brex ramp mercury airwallex
  cruise nuro aurora waymo zoox motional kodiak embark plus tusimple
  crowdstrike zscaler paloaltonetworks sentinelone okta auth0 snyk wiz lacework orca
  datadog newrelic splunk elastic sumologic grafana honeycomb chronosphere
  snowflake databricks confluent mongodb cockroachlabs planetscale neon supabase
  gitlab github hashicorp vercel netlify render fly railway
  twilio sendgrid segment amplitude mixpanel heap fullstory pendo
  robinhood coinbase kraken gemini circle paxos anchorage fireblocks alchemy chainalysis
  peloton whoop oura eightsleep tonal mirror hydrow
  tempus flatiron verily calico grail freenome color 23andme benchling ginkgo recursion insitro
  relativityspace rocketlab planet spire astranis varda hadrian
  supercellgames riotgames blizzard ea activision epicgames unity roblox scopely zynga niantic discordapp
  nvidia amd intel qualcomm arm cerebras groq sambanova graphcore tenstorrent
  netflix hulu disney warnerbros paramount nbcuniversal spotify soundcloud pandora
  doordash grubhub ubereats postmates gopuff instacart shipt
  redfin zillow opendoor compass offerpad divvy
  carta angellist pulley ltse forge equityzen
  gusto rippling justworks deel remote zenefits
  lattice culture-amp fifteenfive leapsome
  webflow framer bubble retool airtable coda notion
  nerdwallet creditkarma mint truebill rocket-money
  linkedin indeed glassdoor ziprecruiter handshake
  samsara motive verkada rhombus
  anduril shield-ai epirus saronic
  chainguard tailscale teleport
  cursor cognition magic poolside augment
  perplexity you glean hebbia
  harvey casetext evenup
  abridge ambience nabla
  sierra decagon parloa
  elevenlabs suno udio
  runway pika luma
  midjourney ideogram
  mistral cohere ai21
  writer jasper copy-ai
  glean moveworks
  vanta drata secureframe
  rippling gusto
  navan tripactions brex
  klaviyo attentive braze iterable
  gong clari outreach salesloft apollo
  hubspot zoominfo
  zapier make workato tray
  hex mode sigma
  dbt fivetran airbyte census hightouch
  benchling latch
  faire whatnot
  turo getaround
  hopper kayak
  sweetgreen cava
  strava
  calm headspace
  duolingo quizlet chegg
  masterclass
  coursera udemy
  handshake
  wealthfront betterment
  chime dave
  sofi upstart
  lemonade root hippo
  oscar clover devoted
  ro hims
  headway alma lyra spring
  carbonhealth one-medical forward
  cityblock
  color tempus
  tia maven
  noom
  whoop oura
  levels
  function`;

const LEVER = `palantir spotify zoox plaid netflix veeva kraken mistral bird cruise nuro aurora atlassian brex
  shopify gopuff wealthfront lucid rivian lucidmotors quora nextdoor whoop strava turo hopper faire whatnot
  udemy coursera masterclass calm headspace noom ro hims ramp rippling deel gusto navan divvy
  anduril shield-ai epirus saronic matchgroup tinder hinge bumble grindr
  binance kucoin okx gemini circle paxos anchorage ledger consensys alchemy chainalysis
  ipsy poshmark thredup stockx goat depop mercari
  figma canva miro loom zoom slack
  kraken netlify vercel render
  scaleai anthropic openai cohere
  sumologic newrelic grafana honeycomb
  cockroachlabs planetscale
  twilio segment amplitude mixpanel heap fullstory pendo
  peloton tonal mirror hydrow
  tempus flatiron verily grail color 23andme
  relativityspace rocketlab planet spire
  riotgames blizzard ea activision epicgames unity scopely zynga niantic
  hulu disney warnerbros paramount soundcloud
  grubhub shipt
  redfin compass offerpad
  angellist pulley forge
  justworks zenefits
  lattice cultureamp leapsome
  webflow framer bubble retool airtable coda
  nerdwallet creditkarma
  indeed glassdoor ziprecruiter handshake
  samsara motive verkada rhombus
  chainguard tailscale teleport
  cursor magic poolside augment
  perplexity glean hebbia
  harvey casetext evenup
  abridge ambience
  sierra decagon
  elevenlabs suno
  runway pika luma
  midjourney ideogram
  ai21 writer jasper
  moveworks
  vanta drata secureframe
  klaviyo attentive braze iterable
  gong clari outreach salesloft apollo
  zoominfo
  zapier workato
  hex mode sigma
  dbt fivetran airbyte census hightouch
  latch
  getaround kayak
  cava
  quizlet chegg
  betterment
  dave upstart
  lemonade root hippo
  clover devoted
  headway alma lyra
  carbonhealth forward
  tia maven
  levels
  yelp zillow zip zoom zscaler zocdoc
  eightfold mindbody classpass
  affinity carta
  groq cerebras sambanova
  waymo
  tiktok bytedance
  discord roblox
  supercell
  grammarly`;

const ASHBY = `ramp openai linear cursor perplexity notion replit elevenlabs sierra harvey supabase plaid cohere runway zapier posthog lovable
  anthropic scale deel rippling vercel modal baseten braintrust cognition deepgram fireworks together-ai anyscale hex
  hugging-face imbue lambda mistral pika suno udio luma ideogram midjourney writer jasper glean moveworks hebbia
  decagon parloa abridge ambience nabla casetext evenup vanta drata secureframe chainguard tailscale teleport
  magic poolside augment character ai21 adept inflection
  mercury brex airwallex marqeta bolt melio column lithic unit increase
  whatnot faire poshmark
  turo hopper
  gusto justworks
  webflow framer retool airtable coda
  nerdwallet
  handshake
  samsara motive verkada rhombus
  anduril shield-ai epirus saronic hadrian varda
  cruise nuro aurora zoox waymo motional
  wiz lacework orca snyk
  datadog grafana honeycomb chronosphere
  snowflake databricks confluent mongodb cockroachlabs planetscale neon
  gitlab netlify render fly railway
  twilio segment amplitude mixpanel heap fullstory pendo
  robinhood coinbase kraken gemini circle paxos anchorage fireblocks alchemy chainalysis
  peloton whoop oura eightsleep tonal
  tempus flatiron verily grail freenome color benchling ginkgo recursion insitro
  relativity rocketlab planet spire astranis
  riotgames blizzard ea epicgames unity scopely zynga niantic
  spotify soundcloud
  doordash instacart gopuff
  redfin zillow opendoor compass
  carta angellist pulley forge
  deel remote
  lattice
  linkedin indeed glassdoor
  duolingo quizlet
  masterclass coursera udemy
  wealthfront betterment
  chime dave sofi upstart
  lemonade root hippo
  oscar clover devoted
  ro hims
  headway alma lyra
  carbonhealth forward
  cityblock
  tia maven
  noom levels
  function
  attentive braze iterable klaviyo
  gong clari outreach salesloft apollo
  zoominfo hubspot
  workato make
  mode sigma
  dbt fivetran airbyte census hightouch
  latch
  getaround kayak
  sweetgreen cava
  strava calm headspace
  chegg
  yelp zip zocdoc
  eightfold classpass mindbody
  affinity
  groq cerebras sambanova tenstorrent
  tiktok
  discord roblox
  supercell
  grammarly
  sourcegraph warp raycast arc browser-company
  descript loom
  figma canva miro
  1password
  bird
  applied-intuition
  chan-zuckerberg-initiative
  dbtlabs
  weights-biases wandb arize
  moonvalley
  kalshi polymarket
  clay
  substack beehiiv
  patreon
  cal
  resend
  loops
  mintlify
  vapi
  retell
  bland
  eleven
  hume
  cartesia
  krea
  higgsfield
  captions
  opus
  gamma
  tome
  pitch
  rewind limitless
  granola
  otter
  fathom
  read
  notta
  mem
  reflect
  tana
  capacities
  amie
  motion
  reclaim
  clockwise
  sunsama
  akiflow
  superhuman
  shortwave
  front
  missive
  spike
  hey
  skiff
  proton`;

const uniq = (s: string) => [...new Set(s.split(/\s+/).map((x) => x.trim()).filter(Boolean))];

async function probe(url: string, ok: (j: unknown) => boolean): Promise<boolean> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { "user-agent": "Mozilla/5.0" } });
    if (!r.ok) return false;
    return ok(await r.json());
  } catch {
    return false;
  }
}

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) await fn(items[i++]!);
    }),
  );
}

const found: Record<string, string[]> = { greenhouse: [], lever: [], ashby: [] };

await pool(uniq(GH), 16, async (b) => {
  if (await probe(`https://boards-api.greenhouse.io/v1/boards/${b}/jobs?content=false`, (j: any) => Array.isArray(j?.jobs) && j.jobs.length > 0))
    found.greenhouse!.push(b);
});
await pool(uniq(LEVER), 16, async (b) => {
  if (await probe(`https://api.lever.co/v0/postings/${b}?mode=json`, (j: any) => Array.isArray(j) && j.length > 0)) found.lever!.push(b);
});
await pool(uniq(ASHBY), 16, async (b) => {
  if (await probe(`https://api.ashbyhq.com/posting-api/job-board/${b}`, (j: any) => Array.isArray(j?.jobs) && j.jobs.length > 0)) found.ashby!.push(b);
});

for (const [k, v] of Object.entries(found)) console.log(k, v.length, JSON.stringify(v.sort()));
