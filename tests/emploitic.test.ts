import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  fetchEmploiticPage,
  mapEmploiticJob,
  parseEmploiticListing,
} from "@/lib/job-sources/emploitic";
import { JobSourceError } from "@/lib/job-sources/types";
import { ingestAllJobs, ingestEmploiticJobs } from "@/lib/jobs-ingest";
import { searchJobs } from "@/lib/jobs-store";

const ENV_KEYS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_URL_NON_POOLING",
  "SUPABASE_DB_URL",
  "EMPLOITIC_ENABLED",
  "EMPLOITIC_PAGES",
  "EMPLOITIC_BASE_URL",
  "EMPLOITIC_USER_AGENT",
  "CAREERJET_API_KEY",
  "CAREERJET_API_URL",
] as const;

let savedEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  delete (globalThis as { __smartCvIngestedJobs?: unknown }).__smartCvIngestedJobs;
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = savedEnv[key];
    }
  }
});

const RAW_ACCOUNTANT = {
  id: "554f380b-68d6-4c6d-bc2b-83eff58b7b4e",
  title: "Comptable Confirmé",
  alias: "comptable-confirme-b97ak",
  description:
    "<h3>Missions</h3><p>Assurer la tenue de la comptabilité générale, la fiscalité, la TVA et les déclarations. Excel.</p>",
  location: [{ label: "Hydra, Daïra Bir Mourad Rais, Alger, Algérie" }],
  contractType: [{ label: "CDI" }],
  workMode: "onsite",
  jobLevel: [{ label: "Confirmé / Expérimenté" }],
  tags: ["comptable", "comptabilité générale"],
  company: { name: "MCSM", alias: "mcsm", sector: { label: "Services" } },
  publishedAt: "2026-12-17T10:39:15.872Z",
};

const RAW_NURSE = {
  id: "11111111-2222-3333-4444-555555555555",
  title: "Infirmier(ère) diplômé(e) d'État",
  alias: "infirmier-alger-x1",
  description:
    "Soins infirmiers auprès des patients, urgences, dossier patient informatisé, hygiène hospitalière.",
  location: [{ label: "Bab El Oued, Daïra Bab El Oued, Alger, Algérie" }],
  contractType: [{ label: "CDD" }],
  workMode: "onsite",
  jobLevel: [{ label: "Débutant / Junior" }],
  tags: ["infirmier", "santé"],
  company: { sector: { label: "Santé" } },
  isAnonymous: true,
  publishedAt: "2026-12-18T08:00:00.000Z",
};

const RAW_STAGE = {
  id: "stage-1",
  title: "Stage assistant marketing digital",
  alias: "stage-assistant-marketing-digital-abc12",
  description: "Stage de 6 mois : community management, communication, marketing digital.",
  location: [{ label: "Oran, Algérie" }],
  contractType: [{ label: "Stage" }],
  jobLevel: [{ label: "Débutant / Junior" }],
  company: { name: "Startup DZ", alias: "startup-dz", sector: { label: "Communication" } },
  publishedAt: "2026-12-16T09:00:00.000Z",
};

function listingHtml(items: unknown[], total = items.length, totalPages = 1) {
  const nextData = {
    props: {
      pageProps: {
        searchResult: {
          data: items,
          total,
          totalPages,
          currentPage: 1,
        },
      },
    },
  };

  return `<!DOCTYPE html><html><head><title>Emploitic</title></head><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nextData)}</script></body></html>`;
}

describe("Emploitic mapping", () => {
  it("maps a raw Emploitic offer to the internal format", () => {
    const accountant = mapEmploiticJob(RAW_ACCOUNTANT);
    expect(accountant).toMatchObject({
      title: "Comptable Confirmé",
      company: "MCSM",
      wilaya: "Alger",
      contract_type: "CDI",
      level: "Mid",
      category: "finance",
      source: "emploitic",
      posted_at: "2026-12-17",
      salary_min: 0,
      salary_max: 0,
      currency: "DZD",
      url: "https://www.emploitic.com/entreprises/mcsm/offres-d-emploi/services/comptable-confirme-b97ak",
    });
    expect(accountant?.skills.join(" ").toLowerCase()).toContain("comptabilité");
  });

  it("maps anonymous companies, health jobs, CDD and Junior level", () => {
    const nurse = mapEmploiticJob(RAW_NURSE);
    expect(nurse).toMatchObject({
      company: "Entreprise",
      wilaya: "Alger",
      contract_type: "CDD",
      level: "Junior",
      category: "sante",
      source: "emploitic",
      posted_at: "2026-12-18",
      url: "https://www.emploitic.com/offres-d-emploi/sante/infirmier-alger-x1",
    });
    expect(nurse?.skills.join(" ").toLowerCase()).toContain("soins");
  });

  it("maps internships and prefers exact URLs from the page", () => {
    const stage = mapEmploiticJob(RAW_STAGE);
    expect(stage).toMatchObject({
      company: "Startup DZ",
      wilaya: "Oran",
      contract_type: "Stage",
      level: "Junior",
      category: "commerce",
    });

    const exactUrl = "https://www.emploitic.com/entreprises/mcsm/offres-d-emploi/services/comptable-confirme-b97ak";
    const mapped = mapEmploiticJob(RAW_ACCOUNTANT, new Map([["comptable-confirme-b97ak", exactUrl]]));
    expect(mapped?.url).toBe(exactUrl);

    expect(mapEmploiticJob({ title: "   " })).toBeNull();
  });
});

describe("Emploitic public listing parser", () => {
  it("parses the embedded Next.js data and extracts offers", () => {
    const page = parseEmploiticListing(
      listingHtml([RAW_ACCOUNTANT, RAW_NURSE, RAW_NURSE, RAW_STAGE], 4581, 230)
    );

    expect(page.hits).toBe(4581);
    expect(page.pages).toBe(230);
    expect(page.jobs).toHaveLength(3);
    expect(page.jobs.map((job) => job.category)).toEqual(["finance", "sante", "commerce"]);
    expect(page.jobs[1].url).toBe(
      "https://www.emploitic.com/offres-d-emploi/sante/infirmier-alger-x1"
    );
  });

  it("dedupes offers sharing the same (title, company, date) conflict key", () => {
    const duplicate = {
      ...RAW_NURSE,
      id: "duplicate-id",
      alias: "infirmier-alger-x2-copy",
      company: { name: "Entreprise", sector: { label: "Santé" } },
    };
    const page = parseEmploiticListing(listingHtml([RAW_NURSE, duplicate], 2, 1));
    expect(page.jobs).toHaveLength(1);
    expect(page.jobs[0].url).toBe(
      "https://www.emploitic.com/offres-d-emploi/sante/infirmier-alger-x1"
    );

    // Raw nurse is anonymous → company "Entreprise" ; on aligne le doublon.
    const anonymousDuplicate = {
      ...RAW_NURSE,
      id: "duplicate-id-2",
      alias: "infirmier-alger-x3-copy",
    };
    const page2 = parseEmploiticListing(listingHtml([RAW_NURSE, anonymousDuplicate], 2, 1));
    expect(page2.jobs).toHaveLength(1);
  });

  it("throws a clear error on invalid payloads", () => {
    expect(() => parseEmploiticListing("<html>blocked</html>")).toThrow(JobSourceError);
    try {
      parseEmploiticListing("<html>blocked</html>");
    } catch (error) {
      expect((error as JobSourceError).code).toBe("bad_payload");
    }
  });

  it("fetches a listing page with the configured base URL and user agent", async () => {
    process.env.EMPLOITIC_BASE_URL = "https://mock.emploitic.local";
    process.env.EMPLOITIC_USER_AGENT = "SmartCV-Test/1.0";
    const fetchMock = vi.fn(async () => new Response(listingHtml([RAW_NURSE], 1, 1), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const page = await fetchEmploiticPage(2);
    expect(page.jobs).toHaveLength(1);

    const [calledUrl, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(calledUrl).toBe("https://mock.emploitic.local/offres-d-emploi?page=2");
    expect((init.headers as Record<string, string>)["User-Agent"]).toBe("SmartCV-Test/1.0");
  });

  it("reports disabled source and blocked responses", async () => {
    process.env.EMPLOITIC_ENABLED = "false";
    await expect(fetchEmploiticPage(1)).rejects.toMatchObject({ code: "not_configured", status: 503 });

    delete process.env.EMPLOITIC_ENABLED;
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Forbidden", { status: 403 })));
    await expect(fetchEmploiticPage(1)).rejects.toMatchObject({ code: "blocked" });
  });
});

describe("Emploitic ingestion", () => {
  it("imports Emploitic offers, dedupes and makes them searchable", async () => {
    process.env.EMPLOITIC_BASE_URL = "https://mock.emploitic.local";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(listingHtml([RAW_ACCOUNTANT, RAW_NURSE, RAW_STAGE], 3, 1), { status: 200 }))
    );

    const dry = await ingestEmploiticJobs({ pages: 2, dryRun: true });
    expect(dry.dry_run).toBe(true);
    expect(dry.inserted).toBe(0);
    expect(dry.fetched).toBe(3);
    expect(dry.pages_fetched).toBe(1);

    const first = await ingestEmploiticJobs({ pages: 2 });
    expect(first.source).toBe("emploitic");
    expect(first.fetched).toBe(3);
    expect(first.inserted).toBe(3);
    expect(first.updated).toBe(0);
    expect(first.skipped).toBe(0);

    const second = await ingestEmploiticJobs({ pages: 2 });
    expect(second.inserted).toBe(0);
    expect(second.skipped).toBe(3);

    const nurseJobs = await searchJobs({ q: "infirmier alger", limit: 10 });
    expect(nurseJobs.some((job) => job.title.includes("Infirmier") && job.source === "emploitic")).toBe(true);

    const healthJobs = await searchJobs({ category: "sante", limit: 200 });
    expect(healthJobs.some((job) => job.url?.includes("emploitic.com"))).toBe(true);

    const stageJobs = await searchJobs({ q: "stage marketing oran", limit: 10 });
    expect(stageJobs.some((job) => job.title.includes("assistant marketing") && job.contract_type === "Stage")).toBe(true);
  });

  it("ingestAllJobs runs the free Emploitic source even without Careerjet key", async () => {
    process.env.EMPLOITIC_BASE_URL = "https://mock.emploitic.local";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(listingHtml([RAW_ACCOUNTANT, RAW_NURSE], 2, 1), { status: 200 }))
    );

    const result = await ingestAllJobs({ pages: 1 });
    expect(result.ok).toBe(true);
    expect(result.totals.inserted).toBe(2);

    const emploitic = result.sources.find((run) => run.source === "emploitic");
    const careerjet = result.sources.find((run) => run.source === "careerjet");
    expect(emploitic?.status).toBe("ok");
    expect(careerjet?.status).toBe("skipped");
    expect(careerjet?.reason).toContain("CAREERJET_API_KEY");
  });
});
