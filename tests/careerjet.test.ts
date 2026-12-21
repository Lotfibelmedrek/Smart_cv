import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  cleanJobText,
  fetchCareerjetJobs,
  inferContractType,
  inferLevel,
  mapCareerjetJob,
  toMonthlySalary,
} from "@/lib/job-sources/careerjet";
import { JobSourceError } from "@/lib/job-sources/types";
import { ingestCareerjetJobs, resolveIngestQueries } from "@/lib/jobs-ingest";
import { searchJobs } from "@/lib/jobs-store";

const ENV_KEYS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_URL_NON_POOLING",
  "SUPABASE_DB_URL",
  "CAREERJET_API_KEY",
  "CAREERJET_API_URL",
  "CAREERJET_LOCALE",
  "CAREERJET_AFFID",
  "CAREERJET_USER_IP",
  "CAREERJET_USER_AGENT",
  "JOBS_INGEST_QUERIES",
  "JOBS_INGEST_PAGES",
  "JOBS_INGEST_PAGE_SIZE",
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

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const RAW_JOBS = [
  {
    title: "Infirmier(ère) diplômé(e) d'État",
    company: "CHU Mustapha Pacha",
    date: "Fri, 18 Dec 2026 09:00:00 GMT",
    description:
      "<p>Nous recherchons un(e) infirmier(ère) pour le service des urgences. Soins infirmiers, dossier patient informatisé.</p>",
    locations: "Alger, Algérie",
    job_id: "cj-nurse-1",
    url: "https://www.optioncarriere.dz/jobad/nurse-1",
    salary_currency_code: "DZD",
    salary_min: 720000,
    salary_max: 960000,
    salary_type: "Y",
  },
  {
    title: "Comptable confirmé (CDD)",
    company: "SARL Atlas Distribution",
    date: "Thu, 17 Dec 2026 08:00:00 GMT",
    description:
      "Comptabilité générale, fiscalité, TVA, déclarations mensuelles. Excel avancé. 5 ans d'expérience souhaités.",
    locations: "Oran - Algérie",
    job_id: "cj-account-1",
    url: "https://www.optioncarriere.dz/jobad/account-1",
    salary_currency_code: "DZD",
    salary_min: 70000,
    salary_max: 90000,
    salary_type: "M",
  },
  {
    title: "Stage assistant marketing digital",
    company: "Startup DZ",
    date: "Wed, 16 Dec 2026 10:00:00 GMT",
    description: "Stage de 6 mois en marketing digital : community management, communication.",
    locations: "Algérie",
    job_id: "cj-stage-1",
    url: "https://www.optioncarriere.dz/jobad/stage-1",
    salary_currency_code: "DZD",
    salary_min: 0,
    salary_max: 0,
    salary_type: "M",
  },
];

describe("Careerjet mapping", () => {
  it("cleans HTML and entities", () => {
    expect(cleanJobText("<p>Bonjour&nbsp;le <b>monde</b> &amp; &#233;quipe</p><script>x()</script>")).toBe(
      "Bonjour le monde & équipe"
    );
  });

  it("converts salary types to monthly amounts", () => {
    expect(toMonthlySalary(720000, "Y")).toBe(60000);
    expect(toMonthlySalary(80000, "M")).toBe(80000);
    expect(toMonthlySalary(1000, "D")).toBe(22000);
    expect(toMonthlySalary(500, "H")).toBe(88000);
    expect(toMonthlySalary(0, "M")).toBe(0);
  });

  it("infers contract types and levels", () => {
    expect(inferContractType("Développeur web")).toBe("CDI");
    expect(inferContractType("Stage assistant marketing")).toBe("Stage");
    expect(inferContractType("Comptable (CDD)")).toBe("CDD");
    expect(inferContractType("Alternance data analyst")).toBe("Alternance");
    expect(inferContractType("Mission freelance")).toBe("Freelance");
    expect(inferContractType("Vendeur temps partiel")).toBe("Temps partiel");

    expect(inferLevel("Développeur junior")).toBe("Junior");
    expect(inferLevel("Développeur web")).toBe("Mid");
    expect(inferLevel("Ingénieur senior 5 ans d'expérience")).toBe("Senior");
  });

  it("maps a raw Careerjet job to the internal format", () => {
    const nurse = mapCareerjetJob(RAW_JOBS[0]);
    expect(nurse).not.toBeNull();
    expect(nurse).toMatchObject({
      title: "Infirmier(ère) diplômé(e) d'État",
      company: "CHU Mustapha Pacha",
      wilaya: "Alger",
      salary_min: 60000,
      salary_max: 80000,
      currency: "DZD",
      source: "careerjet",
      posted_at: "2026-12-18",
      category: "sante",
      contract_type: "CDI",
      url: "https://www.optioncarriere.dz/jobad/nurse-1",
    });
    expect(nurse?.skills.join(" ").toLowerCase()).toContain("soins");

    const accountant = mapCareerjetJob(RAW_JOBS[1]);
    expect(accountant).toMatchObject({
      wilaya: "Oran",
      contract_type: "CDD",
      level: "Senior",
      category: "finance",
      salary_min: 70000,
      salary_max: 90000,
      posted_at: "2026-12-17",
    });
    expect(accountant?.skills.length).toBeGreaterThan(0);

    const stage = mapCareerjetJob(RAW_JOBS[2]);
    expect(stage).toMatchObject({
      contract_type: "Stage",
      level: "Junior",
      salary_min: 0,
      salary_max: 0,
      wilaya: "Algérie",
      category: "commerce",
    });

    expect(mapCareerjetJob({ title: "   " })).toBeNull();
  });
});

describe("Careerjet API client", () => {
  it("fails with a clear error when no API key is configured", async () => {
    await expect(fetchCareerjetJobs({ keywords: "infirmier" })).rejects.toMatchObject({
      code: "not_configured",
      status: 503,
    });
  });

  it("calls the API with Basic auth and maps the response", async () => {
    process.env.CAREERJET_API_KEY = "secret-test-key";
    process.env.CAREERJET_API_URL = "https://mock.careerjet.local/v1";
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        type: "JOBS",
        hits: 3,
        pages: 2,
        jobs: RAW_JOBS,
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchCareerjetJobs({ keywords: "infirmier", page: 1, pageSize: 20 });

    expect(result.hits).toBe(3);
    expect(result.pages).toBe(2);
    expect(result.jobs).toHaveLength(3);
    expect(result.jobs[0].category).toBe("sante");

    const [calledUrl, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const parsed = new URL(calledUrl);
    expect(parsed.origin + parsed.pathname).toBe("https://mock.careerjet.local/v1/query");
    expect(parsed.searchParams.get("locale_code")).toBe("fr_DZ");
    expect(parsed.searchParams.get("keywords")).toBe("infirmier");
    expect(parsed.searchParams.get("page")).toBe("1");
    expect(parsed.searchParams.get("page_size")).toBe("20");
    expect(parsed.searchParams.get("sort")).toBe("date");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Basic ${Buffer.from("secret-test-key:", "utf8").toString("base64")}`
    );
  });

  it("returns an empty page for LOCATIONS responses", async () => {
    process.env.CAREERJET_API_KEY = "secret-test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          type: "LOCATIONS",
          locations: [],
          message: "no matching location found",
        })
      )
    );

    const result = await fetchCareerjetJobs({ location: "Inconnu-ville" });
    expect(result.jobs).toEqual([]);
    expect(result.message).toContain("no matching location");
  });

  it("maps HTTP errors to explicit JobSourceError codes", async () => {
    process.env.CAREERJET_API_KEY = "secret-test-key";

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ type: "ERROR", message: "API calls budget exhausted" }, 402))
    );
    await expect(fetchCareerjetJobs({})).rejects.toMatchObject({
      status: 402,
      code: "budget_exhausted",
    });

    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ message: "Unauthorized" }, 401)));
    const error = await fetchCareerjetJobs({}).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(JobSourceError);
    expect((error as JobSourceError).code).toBe("unauthorized");

    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ message: "Unsupported locale code" }, 400)));
    await expect(fetchCareerjetJobs({})).rejects.toMatchObject({
      status: 400,
      code: "bad_request",
    });
  });
});

describe("jobs ingestion", () => {
  it("resolves queries from an explicit list or environment", () => {
    expect(resolveIngestQueries("infirmier|comptable")).toEqual(["infirmier", "comptable"]);
    expect(resolveIngestQueries("")).toEqual([""]);
    process.env.JOBS_INGEST_QUERIES = "developpeur, infirmier | comptable";
    expect(resolveIngestQueries()).toEqual(["developpeur", "infirmier", "comptable"]);
  });

  it("imports Careerjet jobs into the local catalog, dedupes and makes them searchable", async () => {
    process.env.CAREERJET_API_KEY = "secret-test-key";
    process.env.CAREERJET_API_URL = "https://mock.careerjet.local/v1";

    const fetchMock = vi.fn(async (url: string) => {
      const keywords = new URL(url).searchParams.get("keywords") ?? "";
      return jsonResponse({
        type: "JOBS",
        hits: RAW_JOBS.length,
        pages: 1,
        jobs: keywords === "comptable" ? RAW_JOBS.slice(1, 2) : RAW_JOBS,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    // Dry run : aucune écriture.
    const dry = await ingestCareerjetJobs({ keywords: "infirmier", pages: 1, dryRun: true });
    expect(dry.fetched).toBe(3);
    expect(dry.inserted).toBe(0);
    expect(dry.dry_run).toBe(true);
    expect(dry.sample).toHaveLength(3);

    const first = await ingestCareerjetJobs({ keywords: "infirmier|comptable", pages: 1 });
    expect(first.configured).toBe(true);
    expect(first.pages_fetched).toBe(2);
    expect(first.queries).toEqual(["infirmier", "comptable"]);
    // 3 offres de la requête « infirmier » + 1 de « comptable » (déjà présente) = 4, dédupliquées à 3.
    expect(first.fetched).toBe(4);
    expect(first.inserted).toBe(3);
    expect(first.updated).toBe(0);
    expect(first.skipped).toBe(0);

    // Deuxième passage : tout est déjà présent.
    const second = await ingestCareerjetJobs({ keywords: "infirmier", pages: 1 });
    expect(second.inserted).toBe(0);
    expect(second.skipped).toBe(3);

    const nurseJobs = await searchJobs({ q: "infirmier alger", limit: 10 });
    expect(nurseJobs.length).toBeGreaterThan(0);
    expect(nurseJobs[0].title).toContain("Infirmier");
    expect(nurseJobs[0].source).toBe("careerjet");
    expect(nurseJobs[0].salary_min).toBe(60000);

    const healthJobs = await searchJobs({ category: "sante", limit: 200 });
    expect(healthJobs.some((job) => job.title.includes("Infirmier"))).toBe(true);

    const accountantJobs = await searchJobs({ q: "comptable oran", limit: 10 });
    expect(accountantJobs.some((job) => job.title.includes("Comptable"))).toBe(true);
  });

  it("reports a clear error when the API key is missing", async () => {
    await expect(ingestCareerjetJobs({ keywords: "infirmier" })).rejects.toMatchObject({
      code: "not_configured",
      status: 503,
    });
  });
});
