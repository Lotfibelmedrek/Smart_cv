import { normalizeText } from "@/lib/embeddings";
import { detectDomain } from "@/lib/domains";
import {
  cleanJobText,
  inferContractType,
  inferLevel,
} from "@/lib/job-sources/careerjet";
import { extractSkills } from "@/lib/skill-extraction";
import { extractWilaya } from "@/lib/wilayas";

import {
  JobSourceError,
  type ExternalJob,
  type ExternalJobPage,
} from "@/lib/job-sources/types";

/**
 * Source GRATUITE : Emploitic (emploitic.com), premier site d'emploi algérien.
 *
 * Emploitic n'expose pas d'API publique officielle, mais chaque page de
 * recherche publique (`/offres-d-emploi?page=N`) embarque ses 20 dernières
 * offres dans un blob JSON Next.js (`__NEXT_DATA__`). On lit uniquement ces
 * pages publiques, à faible fréquence (2 pages/jour par défaut), avec un
 * User-Agent identifiable, et chaque offre renvoie vers sa page d'origine.
 *
 * Variables d'environnement :
 * - EMPLOITIC_ENABLED    (optionnel, défaut true ; "false" pour désactiver)
 * - EMPLOITIC_PAGES      (optionnel, défaut 2)
 * - EMPLOITIC_BASE_URL   (optionnel, défaut https://www.emploitic.com)
 * - EMPLOITIC_USER_AGENT (optionnel)
 */

const DEFAULT_BASE_URL = "https://www.emploitic.com";
const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 SmartCV-Ingest/1.0";
const LISTING_PATH = "/offres-d-emploi";
const REQUEST_TIMEOUT_MS = 20_000;

export interface EmploiticConfig {
  enabled: boolean;
  baseUrl: string;
  userAgent: string;
}

export function getEmploiticConfig(): EmploiticConfig {
  const flag = (process.env.EMPLOITIC_ENABLED ?? "true").trim().toLowerCase();
  const enabled = !["0", "false", "no", "off"].includes(flag);

  return {
    enabled,
    baseUrl: (process.env.EMPLOITIC_BASE_URL ?? DEFAULT_BASE_URL).trim().replace(/\/+$/, ""),
    userAgent: (process.env.EMPLOITIC_USER_AGENT ?? DEFAULT_USER_AGENT).trim() || DEFAULT_USER_AGENT,
  };
}

export function isEmploiticEnabled(): boolean {
  return getEmploiticConfig().enabled;
}

type EmploiticLabeled = { label?: unknown } | string | null | undefined;

export type EmploiticRawJob = {
  id?: unknown;
  title?: unknown;
  alias?: unknown;
  description?: unknown;
  location?: unknown;
  contractType?: unknown;
  jobLevel?: unknown;
  educationLevel?: unknown;
  workMode?: unknown;
  tags?: unknown;
  company?: unknown;
  publishedAt?: unknown;
  isAnonymous?: unknown;
};

function labelsOf(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return typeof value === "string" && value.trim() ? [value.trim()] : [];
  }

  return value
    .map((entry: EmploiticLabeled) => {
      if (typeof entry === "string") {
        return entry.trim();
      }
      if (entry && typeof entry === "object" && typeof entry.label === "string") {
        return entry.label.trim();
      }
      return "";
    })
    .filter(Boolean);
}

function slugify(value: string) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function truncate(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

function mapEmploiticLevel(labels: string[], text: string) {
  const normalized = normalizeText(labels.join(" "));

  if (/\b(senior|expert|cadre|manager|directeur|dirigeant|principal|lead)\b/.test(normalized)) {
    return "Senior";
  }
  if (/\b(confirme|experimente)\b/.test(normalized)) {
    return "Mid";
  }
  if (/\b(debutant|junior|stagiaire)\b/.test(normalized)) {
    return "Junior";
  }

  return inferLevel(text);
}

function mapEmploiticContract(labels: string[], text: string) {
  const normalized = normalizeText(labels.join(" "));

  if (!normalized) {
    return inferContractType(text);
  }
  if (/\b(stage|stagiaire|internship)\b/.test(normalized)) {
    return "Stage";
  }
  if (/\b(alternance|apprentissage)\b/.test(normalized)) {
    return "Alternance";
  }
  if (/\b(cdd|duree determinee|interim|temporaire)\b/.test(normalized)) {
    return "CDD";
  }
  if (/\b(freelance|independant|mission)\b/.test(normalized)) {
    return "Freelance";
  }
  if (/\b(temps partiel|partiel)\b/.test(normalized)) {
    return "Temps partiel";
  }
  if (/\b(cdi|cdi\b|permanent|plein temps)\b/.test(normalized)) {
    return "CDI";
  }

  return inferContractType(text);
}

function parsePublishedDate(value: unknown) {
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return new Date().toISOString().slice(0, 10);
}

function getCompanyInfo(raw: EmploiticRawJob) {
  const company =
    raw.company && typeof raw.company === "object" ? (raw.company as Record<string, unknown>) : {};
  const name = typeof company.name === "string" ? cleanJobText(company.name) : "";
  const alias = typeof company.alias === "string" ? company.alias.trim() : "";
  const sector =
    company.sector && typeof company.sector === "object"
      ? (company.sector as Record<string, unknown>)
      : {};
  const sectorLabel = typeof sector.label === "string" ? sector.label.trim() : "";

  return { name, alias, sectorLabel };
}

/**
 * Construit l'URL publique d'une offre Emploitic.
 * Si `urlByAlias` (extrait du JSON-LD de la page) contient déjà l'URL exacte,
 * elle est utilisée en priorité ; sinon on reconstruit le chemin standard.
 */
export function buildEmploiticUrl(
  raw: EmploiticRawJob,
  company: { alias: string; sectorLabel: string },
  urlByAlias?: Map<string, string>
) {
  const alias = typeof raw.alias === "string" ? raw.alias.trim() : "";
  if (!alias) {
    return null;
  }

  const fromPage = urlByAlias?.get(alias);
  if (fromPage) {
    return fromPage;
  }

  const sectorSlug = slugify(company.sectorLabel) || "emploi";
  const base = "https://www.emploitic.com";

  return company.alias
    ? `${base}/entreprises/${company.alias}/offres-d-emploi/${sectorSlug}/${alias}`
    : `${base}/offres-d-emploi/${sectorSlug}/${alias}`;
}

/** Transforme une offre brute Emploitic au format interne Smart CV. */
export function mapEmploiticJob(
  raw: EmploiticRawJob,
  urlByAlias?: Map<string, string>
): ExternalJob | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const title = truncate(cleanJobText(raw.title), 140);
  if (!title) {
    return null;
  }

  const company = getCompanyInfo(raw);
  const description = truncate(cleanJobText(raw.description), 480);
  const locationLabels = labelsOf(raw.location);
  const contractLabels = labelsOf(raw.contractType);
  const levelLabels = labelsOf(raw.jobLevel);
  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((tag): tag is string => typeof tag === "string").map((tag) => tag.trim())
    : [];

  const wilaya = extractWilaya(locationLabels[0] ?? "") ?? "Algérie";
  const text = [title, description, tags.join(" ")].join(" ");
  const skills = extractSkills([text, company.name, company.sectorLabel].join(" "), 6);
  const category =
    detectDomain([text, company.name, company.sectorLabel, skills.join(" ")].join(" ")) ?? "autre";
  const url = buildEmploiticUrl(raw, company, urlByAlias);
  const alias = typeof raw.alias === "string" ? raw.alias.trim() : "";
  const externalId =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : (url ?? alias ?? `${title}-${company.name}`);

  return {
    externalId,
    title,
    company: truncate(company.name || "Entreprise", 120),
    wilaya,
    contract_type: mapEmploiticContract(contractLabels, text),
    level: mapEmploiticLevel(levelLabels, text),
    salary_min: 0,
    salary_max: 0,
    currency: "DZD",
    skills,
    description,
    source: "emploitic",
    url,
    posted_at: parsePublishedDate(raw.publishedAt),
    category,
  };
}

function extractUrlByAlias(html: string) {
  const map = new Map<string, string>();
  const matches = html.match(/https:\/\/emploitic\.com\/(?:entreprises|offres-d-emploi)\/[A-Za-z0-9\-_/]+/g) ?? [];

  for (const rawUrl of matches) {
    const cleaned = rawUrl.replace(/[\\",]+$/g, "");
    const alias = cleaned.split("/").filter(Boolean).pop();
    if (alias && !map.has(alias)) {
      map.set(alias, cleaned.replace("https://emploitic.com", "https://www.emploitic.com"));
    }
  }

  return map;
}

/** Extrait les offres depuis le HTML d'une page liste Emploitic. */
export function parseEmploiticListing(html: string): ExternalJobPage {
  const nextDataMatch = html.match(
    /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i
  );

  if (!nextDataMatch) {
    throw new JobSourceError(
      "Réponse Emploitic illisible (données de page absentes).",
      502,
      "bad_payload"
    );
  }

  let payload: {
    props?: { pageProps?: { searchResult?: Record<string, unknown> } };
  };

  try {
    payload = JSON.parse(nextDataMatch[1]);
  } catch {
    throw new JobSourceError("Réponse Emploitic illisible (JSON invalide).", 502, "bad_payload");
  }

  const searchResult = payload.props?.pageProps?.searchResult;
  if (!searchResult || typeof searchResult !== "object") {
    throw new JobSourceError(
      "Réponse Emploitic inattendue (structure de recherche absente).",
      502,
      "bad_payload"
    );
  }

  const rawJobs = Array.isArray(searchResult.data)
    ? (searchResult.data as EmploiticRawJob[])
    : [];
  const urlByAlias = extractUrlByAlias(html);
  const seenUrls = new Set<string>();
  const seenConflictKeys = new Set<string>();
  const jobs: ExternalJob[] = [];

  for (const raw of rawJobs) {
    const job = mapEmploiticJob(raw, urlByAlias);
    if (!job) {
      continue;
    }
    const conflictKey = `${job.title}|${job.company}|${job.posted_at}`;
    if (seenConflictKeys.has(conflictKey) || (job.url && seenUrls.has(job.url))) {
      continue;
    }
    seenConflictKeys.add(conflictKey);
    if (job.url) {
      seenUrls.add(job.url);
    }
    jobs.push(job);
  }

  const total = Number(searchResult.total);
  const totalPages = Number(searchResult.totalPages);

  return {
    jobs,
    hits: Number.isFinite(total) ? total : jobs.length,
    pages: Number.isFinite(totalPages) && totalPages > 0 ? totalPages : 1,
  };
}

/** Récupère une page publique d'offres Emploitic et la normalise. */
export async function fetchEmploiticPage(
  page = 1,
  options: { fetchImpl?: typeof fetch } = {}
): Promise<ExternalJobPage> {
  const config = getEmploiticConfig();
  if (!config.enabled) {
    throw new JobSourceError(
      "Import Emploitic désactivé (EMPLOITIC_ENABLED=false).",
      503,
      "not_configured"
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const safePage = Math.min(Math.max(1, Math.trunc(page)), 50);
  const url = `${config.baseUrl}${LISTING_PATH}${safePage > 1 ? `?page=${safePage}` : ""}`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: {
        "User-Agent": config.userAgent,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "fr-FR,fr;q=0.9",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur réseau inconnue";
    throw new JobSourceError(`Emploitic injoignable : ${message}`, 502, "network_error");
  }

  if (!response.ok) {
    if (response.status === 429 || response.status === 403) {
      throw new JobSourceError(
        `Emploitic a refusé la requête (${response.status}). Réessayez plus tard.`,
        502,
        "blocked"
      );
    }
    throw new JobSourceError(`Erreur Emploitic (${response.status}).`, 502, "upstream_error");
  }

  const html = await response.text();
  return parseEmploiticListing(html);
}
