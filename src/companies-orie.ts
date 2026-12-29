import { amazon } from "./sources/amazon.js";
import { apple } from "./sources/apple.js";
import { ashby } from "./sources/ashby.js";
import { google } from "./sources/google.js";
import { greenhouse } from "./sources/greenhouse.js";
import { lever } from "./sources/lever.js";
import { jobrightList } from "./sources/lists.js";
import { meta } from "./sources/meta.js";
import { microsoft } from "./sources/microsoft.js";
import { tiktok } from "./sources/tiktok.js";
import { workday } from "./sources/workday.js";
import type { Source } from "./types.js";

const WD_SEARCHES = ["intern supply chain", "intern operations", "intern industrial engineering", "intern logistics"];

/** One page per search, to stay within Workday's rate limits. */
const wd = (company: string, host: string, tenant: string, site: string) =>
  workday(company, host, tenant, site, WD_SEARCHES, 20);

/** A second query set against a site the main list already polls. */
const requery = (source: Source): Source => ({ ...source, name: `${source.name}:orie` });

export const orieSources: Source[] = [
  // Extra ORIE queries on big tech
  ...[
    apple(["supply chain intern", "operations intern", "manufacturing intern", "industrial engineering intern"]),
    google([
      "supply chain intern",
      "operations intern",
      "operations research",
      "industrial engineering intern",
      "manufacturing intern",
      "logistics intern",
    ]),
    amazon([
      "supply chain intern",
      "operations research intern",
      "industrial engineering intern",
      "logistics intern",
      "operations intern",
      "procurement intern",
      "area manager intern",
    ]),
    microsoft(["intern supply chain", "intern operations", "intern manufacturing"]),
    meta(["supply chain", "operations", "sourcing"]),
    tiktok(["supply chain", "operations", "logistics"]),

    // Extra ORIE queries on Workday tenants
    wd("NVIDIA", "nvidia.wd5.myworkdayjobs.com", "nvidia", "NVIDIAExternalCareerSite"),
    wd("Broadcom", "broadcom.wd1.myworkdayjobs.com", "broadcom", "External_Career"),
    wd("KLA", "kla.wd1.myworkdayjobs.com", "kla", "Search"),
    wd("Marvell", "marvell.wd1.myworkdayjobs.com", "marvell", "MarvellCareers"),
    wd("Analog Devices", "analogdevices.wd1.myworkdayjobs.com", "analogdevices", "External"),
    wd("Logitech", "logitech.wd5.myworkdayjobs.com", "logitech", "Logitech"),
    wd("Target", "target.wd5.myworkdayjobs.com", "target", "targetcareers"),
    wd("Coca-Cola", "coke.wd1.myworkdayjobs.com", "coke", "coca-cola-careers"),
    wd("Mondelez", "mdlz.wd3.myworkdayjobs.com", "mdlz", "External"),
    wd("Northrop Grumman", "ngc.wd1.myworkdayjobs.com", "ngc", "Northrop_Grumman_External_Site"),
    wd("Pfizer", "pfizer.wd1.myworkdayjobs.com", "pfizer", "PfizerCareers"),
    wd("Moderna", "modernatx.wd1.myworkdayjobs.com", "modernatx", "M_tx"),
    wd("Illumina", "illumina.wd1.myworkdayjobs.com", "illumina", "illumina-careers"),
  ].map(requery),

  // Pharma, biotech, medtech
  wd("Gilead", "gilead.wd1.myworkdayjobs.com", "gilead", "gileadcareers"),
  wd("Amgen", "amgen.wd1.myworkdayjobs.com", "amgen", "Careers"),
  wd("Regeneron", "regeneron.wd1.myworkdayjobs.com", "regeneron", "Careers"),
  wd("Novartis", "novartis.wd3.myworkdayjobs.com", "novartis", "Novartis_Careers"),
  wd("AstraZeneca", "astrazeneca.wd3.myworkdayjobs.com", "astrazeneca", "Careers"),
  wd("Sanofi", "sanofi.wd3.myworkdayjobs.com", "sanofi", "SanofiCareers"),
  wd("Vertex", "vrtx.wd501.myworkdayjobs.com", "vrtx", "vertex_careers"),
  wd("Danaher", "danaher.wd1.myworkdayjobs.com", "danaher", "DanaherJobs"),
  wd("Medtronic", "medtronic.wd1.myworkdayjobs.com", "medtronic", "MedtronicCareers"),
  wd("Stryker", "stryker.wd1.myworkdayjobs.com", "stryker", "StrykerCareers"),
  wd("Baxter", "baxter.wd1.myworkdayjobs.com", "baxter", "baxter"),
  wd("McKesson", "mckesson.wd3.myworkdayjobs.com", "mckesson", "External_Careers"),
  greenhouse("Ginkgo Bioworks", "ginkgobioworks"),
  greenhouse("Twist Bioscience", "twistbioscience"),
  greenhouse("Natera", "natera"),

  // Transportation, logistics, supply chain tech, manufacturing
  wd("J.B. Hunt", "jbhunt.wd501.myworkdayjobs.com", "jbhunt", "Careers"),
  wd("FedEx", "fedex.wd1.myworkdayjobs.com", "fedex", "FXE-US_External_Career_Site"),
  wd("Southwest Airlines", "southwest.wd1.myworkdayjobs.com", "swa", "external"),
  greenhouse("project44", "project44"),
  greenhouse("FourKites", "fourkites"),
  greenhouse("Flexe", "flexe"),
  greenhouse("Locus Robotics", "locusrobotics"),
  greenhouse("Outrider", "outrider"),
  greenhouse("Redwood Materials", "redwoodmaterials"),
  ashby("Skydio", "skydio"),
  lever("Hermeus", "hermeus"),

  // Community list
  jobrightList("jobright-ai/2026-Management-Internship"),
];

export const ORIE_DIRECT_COMPANIES = Array.from(
  new Set(orieSources.flatMap((source) => (source.company ? [source.company] : []))),
);
