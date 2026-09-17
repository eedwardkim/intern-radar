// Probe Workday CXS endpoints: "Company|host|tenant|site" per line. Usage: npx tsx scripts/probe-workday.mts
const CANDIDATES = `
Salesforce|salesforce.wd12.myworkdayjobs.com|salesforce|External_Career_Site
PayPal|paypal.wd1.myworkdayjobs.com|paypal|jobs
eBay|ebay.wd5.myworkdayjobs.com|ebay|apply
Visa|visa.wd5.myworkdayjobs.com|visa|Visa
Mastercard|mastercard.wd1.myworkdayjobs.com|mastercard|CorporateCareers
HP|hp.wd5.myworkdayjobs.com|hp|ExternalCareerSite
HPE|hpe.wd5.myworkdayjobs.com|hpe|Jobsathpe
Workday|workday.wd5.myworkdayjobs.com|workday|Workday
Autodesk|autodesk.wd1.myworkdayjobs.com|autodesk|Ext
Broadcom|broadcom.wd1.myworkdayjobs.com|broadcom|External_Career
AMD|amd.wd1.myworkdayjobs.com|amd|External
Qualcomm|qualcomm.wd5.myworkdayjobs.com|qualcomm|External
Micron|micron.wd1.myworkdayjobs.com|micron|External
Applied Materials|amat.wd1.myworkdayjobs.com|amat|External
Lam Research|lamresearch.wd1.myworkdayjobs.com|lamresearch|LamCareers
KLA|kla.wd1.myworkdayjobs.com|kla|Search
Western Digital|wd.wd5.myworkdayjobs.com|wd|WDCareers
Seagate|seagatecareers.wd5.myworkdayjobs.com|seagatecareers|SeagateCareers
Nike|nike.wd1.myworkdayjobs.com|nike|nikecareers
Target|target.wd5.myworkdayjobs.com|target|targetcareers
Chevron|chevron.wd5.myworkdayjobs.com|chevron|jobs
Levi Strauss|levi.wd5.myworkdayjobs.com|levi|External
Williams-Sonoma|wsgc.wd5.myworkdayjobs.com|wsgc|WSI_External_Career_Site
Gap|gap.wd1.myworkdayjobs.com|gap|gapinc
Gilead|gilead.wd1.myworkdayjobs.com|gilead|gileadcareers
Genentech|gene.wd5.myworkdayjobs.com|gene|gene
Comcast|comcast.wd5.myworkdayjobs.com|comcast|Comcast_Careers
Warner Bros. Discovery|warnerbros.wd5.myworkdayjobs.com|warnerbros|global
Capital One|capitalone.wd12.myworkdayjobs.com|capitalone|Capital_One
BlackRock|blackrock.wd1.myworkdayjobs.com|blackrock|BlackRock_Professional
Zoom|zoom.wd5.myworkdayjobs.com|zoom|Zoom
Nutanix|nutanix.wd1.myworkdayjobs.com|nutanix|Nutanix_Careers
Pure Storage|purestorage.wd1.myworkdayjobs.com|purestorage|PureStorage
Juniper|juniper.wd5.myworkdayjobs.com|juniper|External
Fortinet|fortinet.wd1.myworkdayjobs.com|fortinet|fortinetcareers
PepsiCo|pepsico.wd1.myworkdayjobs.com|pepsico|PepsiCoCareers
Coca-Cola|coke.wd1.myworkdayjobs.com|coke|coca-cola-careers
Pfizer|pfizer.wd1.myworkdayjobs.com|pfizer|PfizerCareers
Boeing|boeing.wd1.myworkdayjobs.com|boeing|EXTERNAL_CAREERS
RTX|rtx.wd5.myworkdayjobs.com|rtx|RTX
3M|3m.wd1.myworkdayjobs.com|3m|Search
Caterpillar|cat.wd5.myworkdayjobs.com|cat|CaterpillarCareers
John Deere|deere.wd5.myworkdayjobs.com|deere|John_Deere_Careers
Home Depot|homedepot.wd5.myworkdayjobs.com|homedepot|CareerDepot
Lowe's|lowes.wd5.myworkdayjobs.com|lowes|LWS_External
Best Buy|bestbuy.wd1.myworkdayjobs.com|bestbuy|BestBuy_Careers
CVS Health|cvshealth.wd1.myworkdayjobs.com|cvshealth|CVS_Health_Careers
Elevance Health|elevancehealth.wd1.myworkdayjobs.com|elevancehealth|ANT
Cigna|cigna.wd5.myworkdayjobs.com|cigna|cignacareers
Humana|humana.wd5.myworkdayjobs.com|humana|Humana_External_Career_Site
Sony|sonyglobal.wd1.myworkdayjobs.com|sonyglobal|SonyGlobalCareers
Sony Interactive|sonyinteractive.wd1.myworkdayjobs.com|sonyinteractive|SIEJobs
Activision Blizzard|activision.wd1.myworkdayjobs.com|activision|External
Nintendo|nintendo.wd5.myworkdayjobs.com|nintendo|Nintendo
Electronic Arts|ea.wd1.myworkdayjobs.com|ea|EA_Careers
Marriott|marriott.wd1.myworkdayjobs.com|marriott|marriottinternational
Hilton|hilton.wd1.myworkdayjobs.com|hilton|HiltonCareers
McDonald's|mcdonalds.wd1.myworkdayjobs.com|mcdonalds|External
Kaiser Permanente|kp.wd1.myworkdayjobs.com|kp|KP
PG&E|pge.wd1.myworkdayjobs.com|pge|PGE_Careers
Cisco|cisco.wd5.myworkdayjobs.com|cisco|External
Dell|dell.wd1.myworkdayjobs.com|dell|External
ServiceNow|servicenow.wd1.myworkdayjobs.com|servicenow|External
Splunk|splunk.wd1.myworkdayjobs.com|splunk|External
Snap|wd1.myworkdaysite.com|snapchat|snap
Uber|uber.wd5.myworkdayjobs.com|uber|External
Intuit|intuit.wd1.myworkdayjobs.com|intuit|Intuit
Tesla|tesla.wd5.myworkdayjobs.com|tesla|External
Netflix|netflix.wd1.myworkdayjobs.com|netflix|Netflix
Walmart|walmart.wd5.myworkdayjobs.com|walmart|WalmartExternal
Costco|costco.wd1.myworkdayjobs.com|costco|Costco_Careers
Starbucks|starbucks.wd1.myworkdayjobs.com|starbucks|1
Wells Fargo|wd1.myworkdaysite.com|wf|WellsFargoJobs
Charles Schwab|schwabjobs.wd5.myworkdayjobs.com|schwabjobs|External
Deloitte|deloitte.wd1.myworkdayjobs.com|deloitte|External
Accenture|accenture.wd3.myworkdayjobs.com|accenture|AccentureCareers
Bain|bain.wd1.myworkdayjobs.com|bain|Global_Careers
BCG|bcg.wd1.myworkdayjobs.com|bcg|BCG
McKinsey|mckinsey.wd1.myworkdayjobs.com|mckinsey|External
Lockheed Martin|lockheedmartin.wd5.myworkdayjobs.com|lockheedmartin|External
Northrop Grumman|ngc.wd1.myworkdayjobs.com|ngc|Northrop_Grumman_External_Site
Honeywell|honeywell.wd5.myworkdayjobs.com|honeywell|Honeywell
Medtronic|medtronic.wd1.myworkdayjobs.com|medtronic|MedtronicCareers
Thermo Fisher|thermofisher.wd1.myworkdayjobs.com|thermofisher|External
Abbott|abbott.wd5.myworkdayjobs.com|abbott|abbottcareers
Amgen|amgen.wd1.myworkdayjobs.com|amgen|Careers
AbbVie|abbvie.wd5.myworkdayjobs.com|abbvie|External
Bristol Myers Squibb|bristolmyerssquibb.wd5.myworkdayjobs.com|bristolmyerssquibb|BMS
Eli Lilly|lilly.wd5.myworkdayjobs.com|lilly|LLY
Johnson & Johnson|jnj.wd5.myworkdayjobs.com|jnj|JNJ
Moderna|modernatx.wd1.myworkdayjobs.com|modernatx|M_tx
Illumina|illumina.wd1.myworkdayjobs.com|illumina|illumina-careers
Intuitive|intuitive.wd1.myworkdayjobs.com|intuitive|Intuitive_Careers
Veeva|veeva.wd1.myworkdayjobs.com|veeva|External
Synopsys|synopsys.wd1.myworkdayjobs.com|synopsys|Synopsys_Careers
Cadence|cadence.wd1.myworkdayjobs.com|cadence|External_Careers
Arm|arm.wd3.myworkdayjobs.com|arm|External
Marvell|marvell.wd1.myworkdayjobs.com|marvell|MarvellCareers
Analog Devices|analogdevices.wd1.myworkdayjobs.com|analogdevices|External
Texas Instruments|ti.wd1.myworkdayjobs.com|ti|External
Skyworks|skyworks.wd1.myworkdayjobs.com|skyworks|External
Logitech|logitech.wd5.myworkdayjobs.com|logitech|Logitech
GoPro|gopro.wd5.myworkdayjobs.com|gopro|External
Fitbit|fitbit.wd1.myworkdayjobs.com|fitbit|External
Garmin|garmin.wd5.myworkdayjobs.com|garmin|External
Sonos|sonos.wd1.myworkdayjobs.com|sonos|Sonos
Peloton|peloton.wd1.myworkdayjobs.com|peloton|External
Lululemon|lululemon.wd3.myworkdayjobs.com|lululemon|lululemon
Sephora|sephora.wd5.myworkdayjobs.com|sephora|Sephora_US
Ulta|ulta.wd1.myworkdayjobs.com|ulta|External
Chipotle|chipotle.wd5.myworkdayjobs.com|chipotle|External
Wayfair|wayfair.wd1.myworkdayjobs.com|wayfair|External
Expedia|expedia.wd5.myworkdayjobs.com|expedia|search
Booking|booking.wd3.myworkdayjobs.com|booking|External
Yahoo|yahoo.wd5.myworkdayjobs.com|yahoo|careers
Verizon|verizon.wd1.myworkdayjobs.com|verizon|verizon
T-Mobile|tmobile.wd1.myworkdayjobs.com|tmobile|External
AT&T|att.wd1.myworkdayjobs.com|att|External
Disney|disney.wd5.myworkdayjobs.com|disney|disneycareer
NBCUniversal|nbcuni.wd5.myworkdayjobs.com|nbcuni|External
Paramount|paramount.wd1.myworkdayjobs.com|paramount|Paramount
Fox|fox.wd1.myworkdayjobs.com|fox|Fox
iHeartMedia|iheartmedia.wd5.myworkdayjobs.com|iheartmedia|External
Spotify|spotify.wd1.myworkdayjobs.com|spotify|External
Live Nation|livenation.wd1.myworkdayjobs.com|livenation|LNE
Ticketmaster|ticketmaster.wd1.myworkdayjobs.com|ticketmaster|External
Vertiv|vertiv.wd1.myworkdayjobs.com|vertiv|External
Philips|philips.wd3.myworkdayjobs.com|philips|jobs-and-careers
Adidas|adidas.wd1.myworkdayjobs.com|adidas|External
Under Armour|underarmour.wd1.myworkdayjobs.com|underarmour|Careers
Mattel|mattel.wd1.myworkdayjobs.com|mattel|Mattel
Hasbro|hasbro.wd5.myworkdayjobs.com|hasbro|External
Roku|roku.wd1.myworkdayjobs.com|roku|External
DocuSign|docusign.wd1.myworkdayjobs.com|docusign|External
Okta|okta.wd1.myworkdayjobs.com|okta|External
Atlassian|atlassian.wd1.myworkdayjobs.com|atlassian|External
Twilio|twilio.wd1.myworkdayjobs.com|twilio|External
Zendesk|zendesk.wd1.myworkdayjobs.com|zendesk|External
HubSpot|hubspot.wd1.myworkdayjobs.com|hubspot|External
Shopify|shopify.wd1.myworkdayjobs.com|shopify|External
Square|square.wd1.myworkdayjobs.com|square|External
Fiserv|fiserv.wd5.myworkdayjobs.com|fiserv|EXT
FIS|fis.wd5.myworkdayjobs.com|fis|SearchJobs
Global Payments|globalpayments.wd5.myworkdayjobs.com|globalpayments|External
Intercontinental Exchange|ice.wd5.myworkdayjobs.com|ice|External
Nasdaq|nasdaq.wd1.myworkdayjobs.com|nasdaq|Global_External_Site
S&P Global|spgi.wd5.myworkdayjobs.com|spgi|SPGI_Careers
Moody's|moodys.wd1.myworkdayjobs.com|moodys|External
Bloomberg|bloomberg.wd1.myworkdayjobs.com|bloomberg|External
Northwestern Mutual|northwesternmutual.wd5.myworkdayjobs.com|northwesternmutual|CORPORATE-CAREERS
State Farm|statefarm.wd1.myworkdayjobs.com|statefarm|Careers
Allstate|allstate.wd5.myworkdayjobs.com|allstate|allstate_careers
Progressive|progressive.wd5.myworkdayjobs.com|progressive|External
Travelers|travelers.wd5.myworkdayjobs.com|travelers|External
Liberty Mutual|libertymutual.wd5.myworkdayjobs.com|libertymutual|External
USAA|usaa.wd1.myworkdayjobs.com|usaa|USAAJOBSWD
Nationwide|nationwide.wd1.myworkdayjobs.com|nationwide|Nationwide_Careers
General Mills|generalmills.wd5.myworkdayjobs.com|generalmills|General_Mills
Kraft Heinz|kraftheinz.wd1.myworkdayjobs.com|kraftheinz|External
Mondelez|mondelez.wd3.myworkdayjobs.com|mondelez|External
Kellogg|kellanova.wd5.myworkdayjobs.com|kellanova|External
Clorox|clorox.wd5.myworkdayjobs.com|clorox|Clorox
Colgate|colgate.wd5.myworkdayjobs.com|colgate|Careers
Estee Lauder|elcompanies.wd1.myworkdayjobs.com|elcompanies|External
L'Oreal|loreal.wd3.myworkdayjobs.com|loreal|External
Unilever|unilever.wd3.myworkdayjobs.com|unilever|External
Nestle|nestle.wd3.myworkdayjobs.com|nestle|External
Anheuser-Busch|abinbev.wd3.myworkdayjobs.com|abinbev|External
Molson Coors|molsoncoors.wd5.myworkdayjobs.com|molsoncoors|External
Constellation Brands|cbrands.wd5.myworkdayjobs.com|cbrands|External
Red Bull|redbull.wd3.myworkdayjobs.com|redbull|External
Ford|ford.wd1.myworkdayjobs.com|ford|External
GM|gm.wd5.myworkdayjobs.com|gm|Careers_GM
Stellantis|stellantis.wd3.myworkdayjobs.com|stellantis|External
Toyota|toyota.wd5.myworkdayjobs.com|toyota|External
Honda|honda.wd1.myworkdayjobs.com|honda|External
Rivian|rivian.wd5.myworkdayjobs.com|rivian|External
Lucid|lucidmotors.wd5.myworkdayjobs.com|lucidmotors|External
Delta|delta.wd5.myworkdayjobs.com|delta|External
United Airlines|united.wd1.myworkdayjobs.com|united|United_External
American Airlines|aa.wd1.myworkdayjobs.com|aa|External
Southwest|southwest.wd1.myworkdayjobs.com|southwest|External
FedEx|fedex.wd1.myworkdayjobs.com|fedex|External
UPS|ups.wd5.myworkdayjobs.com|ups|External
Uline|uline.wd1.myworkdayjobs.com|uline|External
Airbnb|airbnb.wd5.myworkdayjobs.com|airbnb|External
`;

async function probe(host: string, tenant: string, site: string): Promise<number | undefined> {
  try {
    const r = await fetch(`https://${host}/wday/cxs/${tenant}/${site}/jobs`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", "user-agent": "Mozilla/5.0" },
      body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: "intern" }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) return undefined;
    const j = (await r.json()) as { total?: number };
    return j.total;
  } catch {
    return undefined;
  }
}

const lines = CANDIDATES.split("\n").map((l) => l.trim()).filter(Boolean);
let i = 0;
const ok: string[] = [];
const bad: string[] = [];
await Promise.all(
  Array.from({ length: 12 }, async () => {
    while (i < lines.length) {
      const line = lines[i++]!;
      const [company, host, tenant, site] = line.split("|") as [string, string, string, string];
      const total = await probe(host, tenant, site);
      if (total !== undefined) ok.push(`${line}|${total}`);
      else bad.push(company);
    }
  }),
);
console.log("OK", ok.length);
for (const l of ok.sort()) console.log(l);
console.log("BAD", bad.length, bad.sort().join(", "));
