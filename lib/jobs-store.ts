import "server-only";

import seedJobsData from "@/db/seed-jobs.json";

import { dbQuery, isDatabaseEnabled } from "@/lib/db";
import {
  DEFAULT_DOMAIN,
  DOMAINS,
  detectDomain,
  getDomain,
  getDomainLabel,
  isDomainId,
} from "@/lib/domains";
import { cosineSimilarity, isEmbeddingApiEnabled, localEmbedding, normalizeText } from "@/lib/embeddings";
import {
  clamp01,
  computeMatchScore,
  computeSkillOverlap,
  explainMatch,
  formatSalary,
} from "@/lib/matching";

export interface JobRecord {
  id: number;
  title: string;
  company: string;
  wilaya: string;
  contract_type: string;
  level: string;
  salary_min: number;
  salary_max: number;
  currency: string;
  skills: string[];
  description: string;
  source: string;
  url: string | null;
  posted_at: string;
  category: string;
}

export interface JobWithEmbedding extends JobRecord {
  embedding: number[];
}

export interface JobMatchResult extends JobRecord {
  match_score: number;
  semantic_score: number;
  skills_match: string[];
  skills_missing: string[];
  comment: string;
  salary_label: string;
}

export interface CandidateProfile {
  skills: string[];
  level?: string;
  targetRole?: string;
  summary?: string;
  experienceYears?: number;
}

export interface JobFilters {
  q?: string;
  wilaya?: string;
  level?: string;
  contract?: string;
  skill?: string;
  category?: string;
  limit?: number;
}

export interface MarketStats {
  total_jobs: number;
  total_companies: number;
  avg_salary: number;
  levels: Array<{ label: string; count: number }>;
  contracts: Array<{ label: string; count: number }>;
  wilayas: Array<{
    label: string;
    count: number;
    salary_min: number;
    salary_max: number;
    avg_salary: number;
  }>;
  top_skills: Array<{ skill: string; count: number; share: number }>;
  top_companies: Array<{ company: string; count: number }>;
  salary_by_level: Array<{ level: string; min: number; max: number; median: number }>;
  domains: Array<{
    category: string;
    label: string;
    count: number;
    share: number;
    avg_salary: number;
  }>;
  recent_jobs: JobRecord[];
  updated_at: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __smartCvSeedJobs: JobWithEmbedding[] | undefined;
  // eslint-disable-next-line no-var
  var __smartCvJobsSeedPromise: Promise<void> | undefined;
  // eslint-disable-next-line no-var
  var __smartCvIngestedJobs: JobWithEmbedding[] | undefined;
}

type SeedJob = {
  title?: unknown;
  company?: unknown;
  wilaya?: unknown;
  contract_type?: unknown;
  level?: unknown;
  salary_min?: unknown;
  salary_max?: unknown;
  currency?: unknown;
  skills?: unknown;
  description?: unknown;
  source?: unknown;
  url?: unknown;
  posted_at?: unknown;
  category?: unknown;
};

type JobRow = {
  id: number | string;
  title: string;
  company: string;
  wilaya: string;
  contract_type: string;
  level: string;
  salary_min: number;
  salary_max: number;
  currency: string;
  skills: unknown;
  description: string;
  source: string;
  url: string | null;
  posted_at: Date | string;
  category?: string | null;
  embedding: unknown;
};

const DEFAULT_LEVEL = "Mid";

function cleanString(value: unknown, fallback = "") {
  if (typeof value !== "string") {
    return fallback;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function cleanNumber(value: unknown, fallback = 0) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return fallback;
}

function cleanSkills(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0);
}

function normalizeLevel(value: unknown) {
  const level = cleanString(value, DEFAULT_LEVEL).toLowerCase();

  if (level.startsWith("senior")) {
    return "Senior";
  }

  if (level.startsWith("mid")) {
    return "Mid";
  }

  return "Junior";
}

function toIsoDate(value: unknown) {
  const raw = cleanString(value);

  if (raw) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }

  return new Date().toISOString().slice(0, 10);
}

function normalizeCategory(value: unknown, fallbackText = "") {
  const raw = cleanString(value).toLowerCase();
  if (isDomainId(raw)) {
    return raw;
  }
  if (raw) {
    const normalized = normalizeText(raw);
    const byLabel = DOMAINS.find(
      (domain) =>
        normalizeText(domain.fr) === normalized ||
        normalizeText(domain.en) === normalized ||
        domain.ar === raw
    );
    if (byLabel) {
      return byLabel.id;
    }
  }
  if (fallbackText) {
    const detected = detectDomain(fallbackText);
    if (detected) {
      return detected;
    }
  }
  return DEFAULT_DOMAIN;
}

function resolveCategoryFilter(value: string | undefined) {
  const raw = cleanString(value);
  if (!raw) {
    return null;
  }
  const normalized = normalizeText(raw);
  if (isDomainId(normalized)) {
    return normalized;
  }
  const byLabel = DOMAINS.find(
    (domain) =>
      normalizeText(domain.fr) === normalized ||
      normalizeText(domain.en) === normalized ||
      domain.ar === raw
  );
  return byLabel ? byLabel.id : null;
}

function jobToText(job: JobRecord) {
  return [
    job.title,
    job.company,
    job.wilaya,
    `${job.level} ${job.contract_type}`,
    getDomainLabel(job.category, "fr"),
    job.description,
    `Compétences: ${job.skills.join(", ")}`,
  ]
    .filter((part) => part && part.trim().length > 0)
    .join(" | ");
}

function buildSeedJobs(): JobWithEmbedding[] {
  const rawSeed = seedJobsData as unknown as SeedJob[];

  return rawSeed.map((entry, index) => {
    const job: JobRecord = {
      id: index + 1,
      title: cleanString(entry.title, `Poste ${index + 1}`),
      company: cleanString(entry.company, "Entreprise"),
      wilaya: cleanString(entry.wilaya, "Alger"),
      contract_type: cleanString(entry.contract_type, "CDI"),
      level: normalizeLevel(entry.level),
      salary_min: Math.max(0, Math.round(cleanNumber(entry.salary_min, 0))),
      salary_max: Math.max(0, Math.round(cleanNumber(entry.salary_max, 0))),
      currency: cleanString(entry.currency, "DZD"),
      skills: cleanSkills(entry.skills),
      description: cleanString(entry.description),
      source: cleanString(entry.source, "seed"),
      url: cleanString(entry.url) || null,
      posted_at: toIsoDate(entry.posted_at),
      category: normalizeCategory(
        entry.category,
        [cleanString(entry.title), cleanString(entry.description), cleanSkills(entry.skills).join(" ")].join(" ")
      ),
    };

    return { ...job, embedding: localEmbedding(jobToText(job)) };
  });
}

export function getSeedJobs(): JobWithEmbedding[] {
  if (!global.__smartCvSeedJobs) {
    global.__smartCvSeedJobs = buildSeedJobs();
  }

  return global.__smartCvSeedJobs;
}

/** Embedding local d'une offre (utilisé aussi par l'import d'offres externes). */
export function buildJobEmbedding(job: JobRecord): number[] {
  return localEmbedding(jobToText(job));
}

/**
 * Stockage mémoire des offres importées, utilisé uniquement quand la base
 * n'est pas configurée (dev local / tests). En production, les offres vont
 * dans la table `smartcv_jobs`.
 */
export function addInMemoryJobs(
  incoming: Array<Omit<JobRecord, "id">>
): { inserted: number; updated: number; skipped: number } {
  if (!global.__smartCvIngestedJobs) {
    global.__smartCvIngestedJobs = [];
  }

  const store = global.__smartCvIngestedJobs;
  let nextId = store.reduce((max, job) => Math.max(max, job.id), 1_000_000) + 1;
  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const entry of incoming) {
    const key = entry.url
      ? `url:${entry.url}`
      : `key:${entry.title}|${entry.company}|${entry.posted_at}`;
    const existing = store.find((job) =>
      job.url ? `url:${job.url}` === key : `key:${job.title}|${job.company}|${job.posted_at}` === key
    );

    if (existing) {
      const merged: JobRecord = {
        ...entry,
        id: existing.id,
        skills: entry.skills.length >= existing.skills.length ? entry.skills : existing.skills,
        description:
          entry.description.length >= existing.description.length
            ? entry.description
            : existing.description,
        salary_min: entry.salary_min > 0 ? entry.salary_min : existing.salary_min,
        salary_max: entry.salary_max > 0 ? entry.salary_max : existing.salary_max,
      };
      const unchanged =
        existing.title === merged.title &&
        existing.company === merged.company &&
        existing.wilaya === merged.wilaya &&
        existing.contract_type === merged.contract_type &&
        existing.level === merged.level &&
        existing.salary_min === merged.salary_min &&
        existing.salary_max === merged.salary_max &&
        existing.currency === merged.currency &&
        existing.description === merged.description &&
        existing.category === merged.category &&
        existing.url === merged.url &&
        existing.posted_at === merged.posted_at &&
        JSON.stringify(existing.skills) === JSON.stringify(merged.skills);
      if (unchanged) {
        skipped += 1;
        continue;
      }
      Object.assign(existing, { ...merged, embedding: localEmbedding(jobToText(merged)) });
      updated += 1;
      continue;
    }

    const job: JobWithEmbedding = {
      ...entry,
      id: nextId,
      embedding: localEmbedding(jobToText({ ...entry, id: nextId })),
    };
    nextId += 1;
    store.push(job);
    inserted += 1;
  }

  return { inserted, updated, skipped };
}

/** Supprime les offres importées trop anciennes du stockage mémoire (dev). */
export function pruneInMemoryJobs(maxAgeDays = 30): number {
  const store = global.__smartCvIngestedJobs;
  if (!store) {
    return 0;
  }

  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - maxAgeDays);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  const kept = store.filter((job) => job.source === "seed" || job.posted_at >= cutoffIso);
  const removed = store.length - kept.length;
  global.__smartCvIngestedJobs = kept;
  return removed;
}

function mapRow(row: JobRow): JobWithEmbedding | null {
  const job: JobRecord = {
    id: Number(row.id),
    title: cleanString(row.title, "Poste"),
    company: cleanString(row.company, "Entreprise"),
    wilaya: cleanString(row.wilaya, "Alger"),
    contract_type: cleanString(row.contract_type, "CDI"),
    level: normalizeLevel(row.level),
    salary_min: Math.max(0, Math.round(cleanNumber(row.salary_min, 0))),
    salary_max: Math.max(0, Math.round(cleanNumber(row.salary_max, 0))),
    currency: cleanString(row.currency, "DZD"),
    skills: cleanSkills(row.skills),
    description: cleanString(row.description),
    source: cleanString(row.source, "seed"),
    url: cleanString(row.url) || null,
    posted_at:
      row.posted_at instanceof Date
        ? row.posted_at.toISOString().slice(0, 10)
        : toIsoDate(row.posted_at),
    category: normalizeCategory(
      row.category,
      [row.title, row.description, Array.isArray(row.skills) ? row.skills.join(" ") : ""].join(" ")
    ),
  };

  if (!Number.isFinite(job.id)) {
    return null;
  }

  const embedding = Array.isArray(row.embedding)
    ? row.embedding.filter((value): value is number => typeof value === "number")
    : [];

  return {
    ...job,
    embedding: embedding.length > 0 ? embedding : localEmbedding(jobToText(job)),
  };
}

async function ensureJobsSeeded() {
  if (!isDatabaseEnabled()) {
    return;
  }

  if (!global.__smartCvJobsSeedPromise) {
    global.__smartCvJobsSeedPromise = (async () => {
      const jobs = getSeedJobs();
      if (jobs.length === 0) {
        return;
      }

      const countResult = await dbQuery<{ count: number }>(
        "SELECT COUNT(*)::int AS count FROM smartcv_jobs"
      );

      // On insère les offres manquantes même si la table contient déjà des
      // lignes : les nouveaux secteurs ajoutés au seed sont ainsi publiés
      // automatiquement en production, sans script manuel.
      if (Number(countResult.rows[0]?.count ?? 0) >= jobs.length) {
        return;
      }

      const columns = 15;
      const values: unknown[] = [];
      const placeholders = jobs.map((job, index) => {
        const base = index * columns;
        values.push(
          job.title,
          job.company,
          job.wilaya,
          job.contract_type,
          job.level,
          job.salary_min,
          job.salary_max,
          job.currency,
          JSON.stringify(job.skills),
          job.description,
          job.source,
          job.url,
          job.posted_at,
          job.category,
          JSON.stringify(job.embedding)
        );

        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}::jsonb, $${base + 10}, $${base + 11}, $${base + 12}, $${base + 13}::date, $${base + 14}, $${base + 15}::jsonb)`;
      });

      await dbQuery(
        `INSERT INTO smartcv_jobs
           (title, company, wilaya, contract_type, level, salary_min, salary_max, currency, skills, description, source, url, posted_at, category, embedding)
         VALUES ${placeholders.join(", ")}
         ON CONFLICT (title, company, posted_at) DO NOTHING`,
        values
      );
    })().catch((error) => {
      global.__smartCvJobsSeedPromise = undefined;
      throw error;
    });
  }

  await global.__smartCvJobsSeedPromise;
}

export async function listJobsWithEmbeddings(): Promise<JobWithEmbedding[]> {
  if (!isDatabaseEnabled()) {
    return [...(global.__smartCvIngestedJobs ?? []), ...getSeedJobs()];
  }

  try {
    await ensureJobsSeeded();

    const { rows } = await dbQuery<JobRow>(
      `SELECT id, title, company, wilaya, contract_type, level, salary_min, salary_max,
              currency, skills, description, source, url, posted_at, category, embedding
         FROM smartcv_jobs
        ORDER BY posted_at DESC, id DESC`
    );

    const jobs = rows
      .map(mapRow)
      .filter((job): job is JobWithEmbedding => job !== null);

    return jobs.length > 0 ? jobs : getSeedJobs();
  } catch (error) {
    console.warn("[jobs] Falling back to seed jobs:", error);
    return getSeedJobs();
  }
}

export function toPublicJob(job: JobWithEmbedding): JobRecord {
  const { embedding, ...publicJob } = job;
  void embedding;
  return publicJob;
}

function matchesFilter(value: string, filter: string) {
  return normalizeText(value) === normalizeText(filter);
}

export async function searchJobs(filters: JobFilters = {}): Promise<JobRecord[]> {
  const jobs = await listJobsWithEmbeddings();
  const requestedLimit = Number(filters.limit ?? 60);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(1, Math.trunc(requestedLimit)), 200)
    : 60;
  const query = normalizeText(filters.q ?? "").trim();
  const skillFilter = normalizeText(filters.skill ?? "").trim();
  const categoryFilter = resolveCategoryFilter(filters.category);

  const filtered = jobs.filter((job) => {
    if (categoryFilter && job.category !== categoryFilter) {
      return false;
    }

    if (filters.wilaya && !matchesFilter(job.wilaya, filters.wilaya)) {
      return false;
    }

    if (filters.level && !matchesFilter(job.level, filters.level)) {
      return false;
    }

    if (filters.contract && !matchesFilter(job.contract_type, filters.contract)) {
      return false;
    }

    if (skillFilter && !job.skills.some((skill) => normalizeText(skill).includes(skillFilter))) {
      return false;
    }

    if (query) {
      const haystack = normalizeText(
        [
          job.title,
          job.company,
          job.wilaya,
          getDomainLabel(job.category, "fr"),
          getDomainLabel(job.category, "en"),
          getDomainLabel(job.category, "ar"),
          getDomain(job.category)?.keywords.join(" ") ?? "",
          job.description,
          job.skills.join(" "),
        ].join(" ")
      );

      // Chaque mot de la requête doit apparaître dans l'offre (« infirmier alger »
      // trouve les offres d'infirmier à Alger, « comptable oran » celles à Oran).
      const tokens = query.split(/\s+/).filter(Boolean);
      if (!tokens.every((token) => haystack.includes(token))) {
        return false;
      }
    }

    return true;
  });

  return filtered.slice(0, limit).map(toPublicJob);
}

export async function getJobById(id: number): Promise<JobRecord | null> {
  const jobs = await listJobsWithEmbeddings();
  const job = jobs.find((item) => item.id === id);
  return job ? toPublicJob(job) : null;
}

export async function getJobFilterOptions() {
  const jobs = await listJobsWithEmbeddings();
  const unique = (values: string[]) =>
    Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, "fr"));

  const presentCategories = new Set(jobs.map((job) => job.category));
  const categories = DOMAINS.filter((domain) => presentCategories.has(domain.id)).map(
    (domain) => domain.id
  );

  return {
    wilayas: unique(jobs.map((job) => job.wilaya)),
    levels: ["Junior", "Mid", "Senior"],
    contracts: unique(jobs.map((job) => job.contract_type)),
    skills: unique(jobs.flatMap((job) => job.skills)).slice(0, 40),
    categories,
  };
}

function levelGap(candidateLevel: string | undefined, jobLevel: string) {
  const order = ["Junior", "Mid", "Senior"];
  const candidateIndex = order.indexOf(candidateLevel ?? "Junior");
  const jobIndex = order.indexOf(jobLevel);

  if (candidateIndex < 0 || jobIndex < 0) {
    return 0;
  }

  return jobIndex - candidateIndex;
}

export async function matchJobsForCandidate(
  profile: CandidateProfile,
  limit = 8
): Promise<JobMatchResult[]> {
  const jobs = await listJobsWithEmbeddings();
  const skills = profile.skills.filter((skill) => skill.trim().length > 0);
  const profileText = [
    profile.targetRole,
    profile.level,
    profile.experienceYears ? `${profile.experienceYears} ans d'expérience` : "",
    profile.summary,
    `Compétences: ${skills.join(", ")}`,
  ]
    .filter((part) => part && part.trim().length > 0)
    .join(" | ");

  const candidateDomain = detectDomain(profileText);
  const profileEmbedding = localEmbedding(
    candidateDomain ? `${profileText} | ${getDomainLabel(candidateDomain, "fr")}` : profileText
  );
  // Local hashed embeddings produce lower cosine values than neural embeddings,
  // so we rescale them to keep the score readable.
  const calibration = isEmbeddingApiEnabled() ? 1 : 1.9;

  const matches = jobs.map((job) => {
    const similarity = clamp01(cosineSimilarity(profileEmbedding, job.embedding) * calibration);
    const overlap = computeSkillOverlap(skills, job.skills);
    let score = computeMatchScore(similarity, overlap.coverage);
    const gap = levelGap(profile.level, job.level);

    if (gap === 0) {
      score += 4;
    } else if (gap > 0) {
      score -= gap * 7;
    }

    // Bonus de proximité sectorielle : un profil de santé est priorisé sur
    // les offres de santé, un profil BTP sur les offres BTP, etc.
    if (candidateDomain && job.category === candidateDomain) {
      score += 3;
    }

    const matchScore = Math.max(0, Math.min(100, Math.round(score)));

    return {
      ...toPublicJob(job),
      match_score: matchScore,
      semantic_score: Math.round(similarity * 100),
      skills_match: overlap.matched,
      skills_missing: overlap.missing,
      comment: explainMatch({
        similarity,
        matched: overlap.matched,
        missing: overlap.missing,
        jobSkills: job.skills,
      }),
      salary_label: formatSalary(job.salary_min, job.salary_max, job.currency),
    };
  });

  return matches.sort((a, b) => b.match_score - a.match_score).slice(0, limit);
}

function median(values: number[]) {
  if (values.length === 0) {
    return 0;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0
    ? Math.round((sorted[middle - 1] + sorted[middle]) / 2)
    : sorted[middle];
}

function countBy<T>(items: T[], key: (item: T) => string) {
  const counts = new Map<string, number>();

  for (const item of items) {
    const value = key(item);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  return counts;
}

export async function getMarketStats(): Promise<MarketStats> {
  const jobs = await listJobsWithEmbeddings();
  const totalJobs = jobs.length;

  const levelCounts = countBy(jobs, (job) => job.level);
  const contractCounts = countBy(jobs, (job) => job.contract_type);
  const companyCounts = countBy(jobs, (job) => job.company);
  const skillCounts = countBy(jobs, (job) => job.skills.join("|"));

  const skillTally = new Map<string, number>();
  for (const job of jobs) {
    for (const skill of job.skills) {
      const key = skill.trim();
      if (key) {
        skillTally.set(key, (skillTally.get(key) ?? 0) + 1);
      }
    }
  }
  void skillCounts;

  const wilayaGroups = new Map<string, JobRecord[]>();
  for (const job of jobs) {
    const group = wilayaGroups.get(job.wilaya) ?? [];
    group.push(job);
    wilayaGroups.set(job.wilaya, group);
  }

  const salaries = jobs.flatMap((job) => [job.salary_min, job.salary_max]).filter((value) => value > 0);

  const domainGroups = new Map<string, JobRecord[]>();
  for (const job of jobs) {
    const group = domainGroups.get(job.category) ?? [];
    group.push(job);
    domainGroups.set(job.category, group);
  }

  const domains = Array.from(domainGroups.entries())
    .map(([category, group]) => {
      const values = group
        .flatMap((job) => [job.salary_min, job.salary_max])
        .filter((value) => value > 0);

      return {
        category,
        label: getDomainLabel(category, "fr"),
        count: group.length,
        share: totalJobs > 0 ? Math.round((group.length / totalJobs) * 100) : 0,
        avg_salary:
          values.length > 0
            ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
            : 0,
      };
    })
    .sort((a, b) => b.count - a.count);

  const salaryByLevel = ["Junior", "Mid", "Senior"].map((level) => {
    const levelJobs = jobs.filter((job) => job.level === level);
    const values = levelJobs
      .flatMap((job) => [job.salary_min, job.salary_max])
      .filter((value) => value > 0);

    return {
      level,
      min: values.length > 0 ? Math.min(...values) : 0,
      max: values.length > 0 ? Math.max(...values) : 0,
      median: median(values),
    };
  });

  return {
    total_jobs: totalJobs,
    total_companies: companyCounts.size,
    avg_salary: salaries.length > 0 ? Math.round(salaries.reduce((sum, value) => sum + value, 0) / salaries.length) : 0,
    levels: ["Junior", "Mid", "Senior"].map((label) => ({
      label,
      count: levelCounts.get(label) ?? 0,
    })),
    contracts: Array.from(contractCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    wilayas: Array.from(wilayaGroups.entries())
      .map(([label, group]) => {
        const values = group.flatMap((job) => [job.salary_min, job.salary_max]).filter((value) => value > 0);

        return {
          label,
          count: group.length,
          salary_min: values.length > 0 ? Math.min(...values) : 0,
          salary_max: values.length > 0 ? Math.max(...values) : 0,
          avg_salary:
            values.length > 0
              ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
              : 0,
        };
      })
      .sort((a, b) => b.count - a.count),
    top_skills: Array.from(skillTally.entries())
      .map(([skill, count]) => ({
        skill,
        count,
        share: totalJobs > 0 ? Math.round((count / totalJobs) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 18),
    top_companies: Array.from(companyCounts.entries())
      .map(([company, count]) => ({ company, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    salary_by_level: salaryByLevel,
    domains,
    recent_jobs: [...jobs]
      .sort((a, b) => b.posted_at.localeCompare(a.posted_at))
      .slice(0, 6)
      .map(toPublicJob),
    updated_at: new Date().toISOString(),
  };
}
