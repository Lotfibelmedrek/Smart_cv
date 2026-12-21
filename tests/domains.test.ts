import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import seedJobs from "@/db/seed-jobs.json";
import { DOMAIN_IDS, detectDomain, getDomainLabel, isDomainId } from "@/lib/domains";
import {
  getJobFilterOptions,
  getMarketStats,
  matchJobsForCandidate,
  searchJobs,
} from "@/lib/jobs-store";

type SeedJob = { title: string; category: string; skills: string[] };

const jobs = seedJobs as unknown as SeedJob[];

beforeAll(() => {
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  delete process.env.POSTGRES_URL_NON_POOLING;
  delete process.env.SUPABASE_DB_URL;
});

describe("multi-domain seed catalog", () => {
  it("covers at least 20 sectors with several offers each", () => {
    expect(jobs.length).toBeGreaterThanOrEqual(150);

    const counts = new Map<string, number>();
    for (const job of jobs) {
      expect(isDomainId(job.category)).toBe(true);
      counts.set(job.category, (counts.get(job.category) ?? 0) + 1);
    }

    expect(counts.size).toBeGreaterThanOrEqual(20);
    for (const domain of DOMAIN_IDS) {
      if (domain === "autre") {
        continue;
      }
      expect(counts.get(domain) ?? 0).toBeGreaterThanOrEqual(5);
    }
  });

  it("detects sectors from job titles in French, English and Arabic", () => {
    expect(detectDomain("Infirmier(ère) diplômé(e) d'État")).toBe("sante");
    expect(detectDomain("Comptable")).toBe("finance");
    expect(detectDomain("Conducteur(trice) de travaux")).toBe("btp");
    expect(detectDomain("Enseignant(e) de français")).toBe("education");
    expect(detectDomain("Développeur Backend Python")).toBe("informatique");
    expect(detectDomain("Registered Nurse")).toBe("sante");
    expect(detectDomain("ممرض")).toBe("sante");
    expect(getDomainLabel("sante", "ar")).toContain("الصحة");
  });
});

describe("multi-domain jobs store", () => {
  it("filters offers by sector", async () => {
    const healthJobs = await searchJobs({ category: "sante", limit: 200 });
    expect(healthJobs.length).toBeGreaterThan(0);
    expect(healthJobs.every((job) => job.category === "sante")).toBe(true);

    const financeJobs = await searchJobs({ category: "finance", limit: 200 });
    expect(financeJobs.length).toBeGreaterThan(0);
    expect(financeJobs.every((job) => job.category === "finance")).toBe(true);

    const search = await searchJobs({ q: "infirmier", limit: 20 });
    expect(search.length).toBeGreaterThan(0);
    expect(search[0].category).toBe("sante");
  });

  it("matches multi-word searches across title, city and sector", async () => {
    const nurseAlgiers = await searchJobs({ q: "infirmier alger", limit: 20 });
    expect(nurseAlgiers.length).toBeGreaterThan(0);
    expect(nurseAlgiers.every((job) => job.category === "sante" && job.wilaya === "Alger")).toBe(true);

    const accountantBejaia = await searchJobs({ q: "comptable bejaia", limit: 20 });
    expect(accountantBejaia.length).toBeGreaterThan(0);
    expect(
      accountantBejaia.every((job) => job.category === "finance" && job.wilaya === "Béjaïa")
    ).toBe(true);

    const nurseTlemcen = await searchJobs({ q: "infirmier tlemcen", limit: 20 });
    expect(nurseTlemcen.length).toBe(0);
  });

  it("understands Arabic queries through sector keywords", async () => {
    const nurses = await searchJobs({ q: "ممرض", limit: 50 });
    expect(nurses.length).toBeGreaterThan(0);
    expect(nurses.every((job) => job.category === "sante")).toBe(true);

    const accountants = await searchJobs({ q: "محاسب", limit: 50 });
    expect(accountants.length).toBeGreaterThan(0);
    expect(accountants.every((job) => job.category === "finance")).toBe(true);
  });

  it("exposes sector filter options and market stats per sector", async () => {
    const options = await getJobFilterOptions();
    expect(options.categories.length).toBeGreaterThanOrEqual(20);

    const stats = await getMarketStats();
    expect(stats.total_jobs).toBe(jobs.length);
    expect(stats.domains.length).toBeGreaterThanOrEqual(20);
    expect(stats.domains[0].count).toBeGreaterThan(0);
    expect(stats.domains.reduce((sum, item) => sum + item.count, 0)).toBe(stats.total_jobs);
    expect(stats.top_skills.length).toBeGreaterThan(0);
  });

  it("matches a health profile with health offers first", async () => {
    const matches = await matchJobsForCandidate(
      {
        targetRole: "Infirmier diplômé d'État",
        level: "Junior",
        skills: ["Soins infirmiers", "Urgences"],
      },
      5
    );

    expect(matches.length).toBe(5);
    expect(matches[0].category).toBe("sante");
    expect(matches[0].match_score).toBeGreaterThanOrEqual(50);
    expect(matches[0].skills_match.length).toBeGreaterThan(0);
  });

  it("matches an accounting profile with finance offers first", async () => {
    const matches = await matchJobsForCandidate(
      {
        targetRole: "Comptable",
        level: "Mid",
        skills: ["Comptabilité générale", "Fiscalité", "Sage comptabilité"],
      },
      5
    );

    expect(matches[0].category).toBe("finance");
    expect(matches[0].match_score).toBeGreaterThanOrEqual(50);
  });
});
