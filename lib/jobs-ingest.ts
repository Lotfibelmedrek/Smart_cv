import "server-only";

import { dbQuery, isDatabaseEnabled } from "@/lib/db";
import {
  fetchCareerjetJobs,
  getCareerjetConfig,
  isCareerjetEnabled,
} from "@/lib/job-sources/careerjet";
import {
  fetchEmploiticPage,
  getEmploiticConfig,
  isEmploiticEnabled,
} from "@/lib/job-sources/emploitic";
import { JobSourceError, type ExternalJob, type ExternalJobPage } from "@/lib/job-sources/types";
import {
  addInMemoryJobs,
  buildJobEmbedding,
  pruneInMemoryJobs,
  type JobRecord,
} from "@/lib/jobs-store";

const DEFAULT_PAGES = 2;
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGES = 10;
const MAX_PAGE_SIZE = 100;
const DEFAULT_EMPLOITIC_PAGES = 2;
const MAX_EMPLOITIC_PAGES = 15;
const PRUNE_AFTER_DAYS = 30;
const INSERT_CHUNK_SIZE = 40;
const CAREERJET_SOURCE = "careerjet";
const EMPLOITIC_SOURCE = "emploitic";

export interface IngestOptions {
  /** Une ou plusieurs requêtes séparées par « | ». Vide = toutes les offres récentes. */
  keywords?: string;
  location?: string;
  pages?: number;
  pageSize?: number;
  dryRun?: boolean;
}

export interface EmploiticIngestOptions {
  pages?: number;
  dryRun?: boolean;
}

export interface IngestSample {
  title: string;
  company: string;
  wilaya: string;
  contract_type: string;
  level: string;
  salary_min: number;
  salary_max: number;
  currency: string;
  category: string;
  posted_at: string;
  url: string | null;
  skills: string[];
}

export interface IngestSummary {
  source: string;
  configured: boolean;
  dry_run: boolean;
  locale: string;
  queries: string[];
  pages_fetched: number;
  fetched: number;
  inserted: number;
  updated: number;
  skipped: number;
  pruned: number;
  duration_ms: number;
  errors: string[];
  sample: IngestSample[];
}

export interface SourceRun {
  source: string;
  status: "ok" | "skipped" | "error";
  summary?: IngestSummary;
  reason?: string;
  code?: string;
}

export interface IngestAllSummary {
  ok: boolean;
  dry_run: boolean;
  duration_ms: number;
  totals: {
    fetched: number;
    inserted: number;
    updated: number;
    skipped: number;
    pruned: number;
  };
  sources: SourceRun[];
}

function clampInt(value: unknown, fallback: number, min: number, max: number) {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(Math.max(Math.trunc(parsed), min), max);
}

export function resolveIngestQueries(keywords?: string): string[] {
  const raw =
    keywords !== undefined && keywords !== null
      ? keywords
      : (process.env.JOBS_INGEST_QUERIES ?? "");
  const parts = raw
    .split(/[|\n]/)
    .flatMap((part) => (part.includes(",") ? part.split(",") : [part]))
    .map((part) => part.trim());

  // Une chaîne vide signifie « pas de mot-clé » : les offres les plus récentes,
  // tous secteurs confondus.
  const queries = parts.filter(Boolean);
  return queries.length > 0 ? Array.from(new Set(queries)) : [""];
}

function dedupeJobs(jobs: ExternalJob[]): ExternalJob[] {
  const seenUrls = new Set<string>();
  const seenConflictKeys = new Set<string>();
  const result: ExternalJob[] = [];

  for (const job of jobs) {
    // Clé de l'index unique `smartcv_jobs_unique_offer (title, company, posted_at)` :
    // deux offres identiques sur cette clé dans un même INSERT feraient échouer
    // Postgres (« ON CONFLICT DO UPDATE command cannot affect row a second time »).
    const conflictKey = `${job.title}|${job.company}|${job.posted_at}`;
    if (seenConflictKeys.has(conflictKey)) {
      continue;
    }
    if (job.url && seenUrls.has(job.url)) {
      continue;
    }
    seenConflictKeys.add(conflictKey);
    if (job.url) {
      seenUrls.add(job.url);
    }
    result.push(job);
  }

  return result;
}

function toJobRecord(job: ExternalJob): Omit<JobRecord, "id"> {
  return {
    title: job.title,
    company: job.company,
    wilaya: job.wilaya,
    contract_type: job.contract_type,
    level: job.level,
    salary_min: job.salary_min,
    salary_max: job.salary_max,
    currency: job.currency,
    skills: job.skills,
    description: job.description,
    source: job.source,
    url: job.url,
    posted_at: job.posted_at,
    category: job.category,
  };
}

function toSample(job: ExternalJob): IngestSample {
  return {
    title: job.title,
    company: job.company,
    wilaya: job.wilaya,
    contract_type: job.contract_type,
    level: job.level,
    salary_min: job.salary_min,
    salary_max: job.salary_max,
    currency: job.currency,
    category: job.category,
    posted_at: job.posted_at,
    url: job.url,
    skills: job.skills,
  };
}

async function upsertDatabaseJobs(
  jobs: ExternalJob[]
): Promise<{ inserted: number; updated: number; skipped: number; pruned: number }> {
  if (jobs.length === 0) {
    return { inserted: 0, updated: 0, skipped: 0, pruned: 0 };
  }

  // Un même URL peut revenir avec une date de publication différente :
  // on évite ainsi de recréer un doublon.
  const urls = jobs.map((job) => job.url).filter((url): url is string => Boolean(url));
  const existingUrls = new Set<string>();
  if (urls.length > 0) {
    const { rows } = await dbQuery<{ url: string }>(
      "SELECT url FROM smartcv_jobs WHERE url = ANY($1::text[])",
      [urls]
    );
    for (const row of rows) {
      if (row.url) {
        existingUrls.add(row.url);
      }
    }
  }

  const fresh = jobs.filter((job) => !job.url || !existingUrls.has(job.url));
  const skipped = jobs.length - fresh.length;
  let inserted = 0;
  let updated = 0;

  for (let start = 0; start < fresh.length; start += INSERT_CHUNK_SIZE) {
    const chunk = fresh.slice(start, start + INSERT_CHUNK_SIZE);
    const columns = 15;
    const values: unknown[] = [];
    const placeholders = chunk.map((job, index) => {
      const record = toJobRecord(job);
      const embedding = buildJobEmbedding({ ...record, id: 0 });
      const base = index * columns;
      values.push(
        record.title,
        record.company,
        record.wilaya,
        record.contract_type,
        record.level,
        record.salary_min,
        record.salary_max,
        record.currency,
        JSON.stringify(record.skills),
        record.description,
        record.source,
        record.url,
        record.posted_at,
        record.category,
        JSON.stringify(embedding)
      );
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}::jsonb, $${base + 10}, $${base + 11}, $${base + 12}, $${base + 13}::date, $${base + 14}, $${base + 15}::jsonb)`;
    });

    const { rows } = await dbQuery<{ inserted: boolean }>(
      `INSERT INTO smartcv_jobs
         (title, company, wilaya, contract_type, level, salary_min, salary_max, currency, skills, description, source, url, posted_at, category, embedding)
       VALUES ${placeholders.join(", ")}
       ON CONFLICT (title, company, posted_at) DO UPDATE SET
         wilaya = EXCLUDED.wilaya,
         contract_type = EXCLUDED.contract_type,
         level = EXCLUDED.level,
         salary_min = CASE WHEN EXCLUDED.salary_min > 0 THEN EXCLUDED.salary_min ELSE smartcv_jobs.salary_min END,
         salary_max = CASE WHEN EXCLUDED.salary_max > 0 THEN EXCLUDED.salary_max ELSE smartcv_jobs.salary_max END,
         currency = CASE WHEN EXCLUDED.salary_min > 0 THEN EXCLUDED.currency ELSE smartcv_jobs.currency END,
         skills = CASE WHEN jsonb_array_length(EXCLUDED.skills) >= jsonb_array_length(smartcv_jobs.skills) THEN EXCLUDED.skills ELSE smartcv_jobs.skills END,
         description = CASE WHEN length(EXCLUDED.description) > length(smartcv_jobs.description) THEN EXCLUDED.description ELSE smartcv_jobs.description END,
         source = EXCLUDED.source,
         url = COALESCE(EXCLUDED.url, smartcv_jobs.url),
         category = EXCLUDED.category,
         embedding = EXCLUDED.embedding
       RETURNING (xmax = 0) AS inserted`,
      values
    );

    for (const row of rows) {
      if (row.inserted) {
        inserted += 1;
      } else {
        updated += 1;
      }
    }
  }

  // Purge des offres expirées, source par source (on ne touche jamais aux
  // offres du catalogue local « seed »).
  let pruned = 0;
  const sources = Array.from(new Set(jobs.map((job) => job.source)));
  for (const source of sources) {
    const prune = await dbQuery(
      "DELETE FROM smartcv_jobs WHERE source = $1 AND posted_at < CURRENT_DATE - ($2::int * INTERVAL '1 day')",
      [source, PRUNE_AFTER_DAYS]
    );
    pruned += prune.rowCount ?? 0;
  }

  return { inserted, updated, skipped, pruned };
}

async function persistCollected(
  unique: ExternalJob[],
  dryRun: boolean
): Promise<{ inserted: number; updated: number; skipped: number; pruned: number }> {
  if (dryRun) {
    return { inserted: 0, updated: 0, skipped: unique.length, pruned: 0 };
  }

  if (isDatabaseEnabled()) {
    return upsertDatabaseJobs(unique);
  }

  const result = addInMemoryJobs(unique.map(toJobRecord));
  return { ...result, pruned: pruneInMemoryJobs(PRUNE_AFTER_DAYS) };
}

async function collectPages(
  pages: number,
  fetchPage: (page: number) => Promise<ExternalJobPage>
): Promise<{ collected: ExternalJob[]; pagesFetched: number; errors: string[] }> {
  const collected: ExternalJob[] = [];
  const errors: string[] = [];
  let pagesFetched = 0;

  for (let page = 1; page <= pages; page += 1) {
    try {
      const result = await fetchPage(page);
      pagesFetched += 1;
      collected.push(...result.jobs);

      if (result.jobs.length === 0 || page >= result.pages) {
        break;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (pagesFetched === 0) {
        throw error;
      }
      errors.push(message);
      break;
    }
  }

  return { collected, pagesFetched, errors };
}

/**
 * Importe les offres Careerjet (Optioncarriere.dz) dans `smartcv_jobs`.
 * Source payante optionnelle : nécessite CAREERJET_API_KEY.
 * Sans base configurée, les offres sont stockées en mémoire (dev/tests).
 */
export async function ingestCareerjetJobs(options: IngestOptions = {}): Promise<IngestSummary> {
  const startedAt = Date.now();
  const config = getCareerjetConfig();
  if (!config || !isCareerjetEnabled()) {
    throw new JobSourceError(
      "CAREERJET_API_KEY manquant : ajoutez la clé API Careerjet dans les variables d'environnement Vercel.",
      503,
      "not_configured"
    );
  }

  const queries = resolveIngestQueries(options.keywords);
  const pages = clampInt(
    options.pages ?? process.env.JOBS_INGEST_PAGES,
    DEFAULT_PAGES,
    1,
    MAX_PAGES
  );
  const pageSize = clampInt(
    options.pageSize ?? process.env.JOBS_INGEST_PAGE_SIZE,
    DEFAULT_PAGE_SIZE,
    1,
    MAX_PAGE_SIZE
  );
  const dryRun = Boolean(options.dryRun);
  const errors: string[] = [];
  const collected: ExternalJob[] = [];
  let pagesFetched = 0;

  for (const keywords of queries) {
    for (let page = 1; page <= pages; page += 1) {
      try {
        const result = await fetchCareerjetJobs({
          keywords: keywords || undefined,
          location: options.location?.trim() || undefined,
          page,
          pageSize,
          sort: "date",
        });
        pagesFetched += 1;
        collected.push(...result.jobs);

        if (result.jobs.length === 0 || page >= result.pages) {
          break;
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (pagesFetched === 0) {
          throw error;
        }
        errors.push(message);
        break;
      }
    }
  }

  const unique = dedupeJobs(collected);
  const persisted = await persistCollected(unique, dryRun);

  return {
    source: CAREERJET_SOURCE,
    configured: true,
    dry_run: dryRun,
    locale: config.locale,
    queries: queries.map((query) => query || "(toutes offres)"),
    pages_fetched: pagesFetched,
    fetched: collected.length,
    ...persisted,
    duration_ms: Date.now() - startedAt,
    errors,
    sample: unique.slice(0, 10).map(toSample),
  };
}

/**
 * Importe les dernières offres Emploitic (gratuit, sans clé API).
 * Lit uniquement les pages publiques de recherche, 2 pages par défaut.
 */
export async function ingestEmploiticJobs(
  options: EmploiticIngestOptions = {}
): Promise<IngestSummary> {
  const startedAt = Date.now();
  const config = getEmploiticConfig();
  if (!config.enabled) {
    throw new JobSourceError(
      "Import Emploitic désactivé (EMPLOITIC_ENABLED=false).",
      503,
      "not_configured"
    );
  }

  const pages = clampInt(
    options.pages ?? process.env.EMPLOITIC_PAGES,
    DEFAULT_EMPLOITIC_PAGES,
    1,
    MAX_EMPLOITIC_PAGES
  );
  const dryRun = Boolean(options.dryRun);
  const { collected, pagesFetched, errors } = await collectPages(pages, (page) =>
    fetchEmploiticPage(page)
  );
  const unique = dedupeJobs(collected);
  const persisted = await persistCollected(unique, dryRun);

  return {
    source: EMPLOITIC_SOURCE,
    configured: true,
    dry_run: dryRun,
    locale: "fr_DZ",
    queries: ["(dernières offres publiques Emploitic)"],
    pages_fetched: pagesFetched,
    fetched: collected.length,
    ...persisted,
    duration_ms: Date.now() - startedAt,
    errors,
    sample: unique.slice(0, 10).map(toSample),
  };
}

/**
 * Lance l'import de toutes les sources disponibles :
 * - Emploitic (gratuit, toujours actif sauf EMPLOITIC_ENABLED=false) ;
 * - Careerjet (uniquement si CAREERJET_API_KEY est configurée).
 */
export async function ingestAllJobs(options: IngestOptions = {}): Promise<IngestAllSummary> {
  const startedAt = Date.now();
  const dryRun = Boolean(options.dryRun);
  const runs: SourceRun[] = [];

  if (isEmploiticEnabled()) {
    try {
      const summary = await ingestEmploiticJobs({ pages: options.pages, dryRun });
      runs.push({ source: EMPLOITIC_SOURCE, status: "ok", summary });
    } catch (error) {
      const code = error instanceof JobSourceError ? error.code : "internal_error";
      runs.push({
        source: EMPLOITIC_SOURCE,
        status: "error",
        code,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  } else {
    runs.push({
      source: EMPLOITIC_SOURCE,
      status: "skipped",
      reason: "EMPLOITIC_ENABLED=false",
    });
  }

  if (isCareerjetEnabled()) {
    try {
      const summary = await ingestCareerjetJobs(options);
      runs.push({ source: CAREERJET_SOURCE, status: "ok", summary });
    } catch (error) {
      const code = error instanceof JobSourceError ? error.code : "internal_error";
      runs.push({
        source: CAREERJET_SOURCE,
        status: "error",
        code,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  } else {
    runs.push({
      source: CAREERJET_SOURCE,
      status: "skipped",
      reason: "CAREERJET_API_KEY manquant (source payante optionnelle).",
    });
  }

  const totals = runs.reduce(
    (acc, run) => {
      if (run.summary) {
        acc.fetched += run.summary.fetched;
        acc.inserted += run.summary.inserted;
        acc.updated += run.summary.updated;
        acc.skipped += run.summary.skipped;
        acc.pruned += run.summary.pruned;
      }
      return acc;
    },
    { fetched: 0, inserted: 0, updated: 0, skipped: 0, pruned: 0 }
  );

  return {
    ok: runs.some((run) => run.status === "ok"),
    dry_run: dryRun,
    duration_ms: Date.now() - startedAt,
    totals,
    sources: runs,
  };
}
