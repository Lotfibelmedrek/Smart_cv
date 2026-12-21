import { normalizeText } from "@/lib/embeddings";
import { detectDomain } from "@/lib/domains";
import { extractSkills } from "@/lib/skill-extraction";
import { extractWilaya } from "@/lib/wilayas";

import {
  JobSourceError,
  type ExternalJob,
  type ExternalJobPage,
  type ExternalJobQuery,
} from "@/lib/job-sources/types";

/**
 * Adaptateur Careerjet « Job Data API » (Optioncarriere.dz).
 *
 * Documentation : https://www.optioncarriere.dz/recruiter/jobs-data-api/documentation
 * - Endpoint : GET https://data.api.careerjet.net/v1/query
 * - Auth     : Basic { base64(API_KEY + ":") } (mot de passe vide)
 * - Locale   : fr_DZ (Algérie)
 *
 * Variables d'environnement :
 * - CAREERJET_API_KEY      (obligatoire pour activer l'import)
 * - CAREERJET_API_URL      (optionnel, défaut https://data.api.careerjet.net/v1)
 * - CAREERJET_LOCALE       (optionnel, défaut fr_DZ)
 * - CAREERJET_USER_IP      (optionnel, défaut 127.0.0.1)
 * - CAREERJET_USER_AGENT   (optionnel)
 * - CAREERJET_AFFID        (optionnel, identifiant partenaire)
 */

const DEFAULT_API_URL = "https://data.api.careerjet.net/v1";
const DEFAULT_LOCALE = "fr_DZ";
const DEFAULT_USER_IP = "127.0.0.1";
const DEFAULT_USER_AGENT = "SmartCV-JobIngest/1.0 (+https://smart-cv-tau-olive.vercel.app)";
const REQUEST_TIMEOUT_MS = 20_000;

export interface CareerjetConfig {
  apiKey: string;
  apiUrl: string;
  locale: string;
  userIp: string;
  userAgent: string;
  affid?: string;
}

export function getCareerjetConfig(): CareerjetConfig | null {
  const apiKey = (process.env.CAREERJET_API_KEY ?? "").trim();
  if (!apiKey) {
    return null;
  }

  return {
    apiKey,
    apiUrl: (process.env.CAREERJET_API_URL ?? DEFAULT_API_URL).trim().replace(/\/+$/, ""),
    locale: (process.env.CAREERJET_LOCALE ?? DEFAULT_LOCALE).trim() || DEFAULT_LOCALE,
    userIp: (process.env.CAREERJET_USER_IP ?? DEFAULT_USER_IP).trim() || DEFAULT_USER_IP,
    userAgent:
      (process.env.CAREERJET_USER_AGENT ?? DEFAULT_USER_AGENT).trim() || DEFAULT_USER_AGENT,
    affid: (process.env.CAREERJET_AFFID ?? "").trim() || undefined,
  };
}

export function isCareerjetEnabled(): boolean {
  return getCareerjetConfig() !== null;
}

type CareerjetRawJob = {
  title?: unknown;
  company?: unknown;
  date?: unknown;
  description?: unknown;
  locations?: unknown;
  job_id?: unknown;
  url?: unknown;
  salary_currency_code?: unknown;
  salary_max?: unknown;
  salary_min?: unknown;
  salary_type?: unknown;
};

type CareerjetRawResponse = {
  type?: unknown;
  hits?: unknown;
  pages?: unknown;
  message?: unknown;
  jobs?: unknown;
};

const HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  hellip: "…",
  ndash: "–",
  mdash: "—",
  eacute: "é",
  egrave: "è",
  agrave: "à",
  ccedil: "ç",
  ugrave: "ù",
  ocirc: "ô",
  icirc: "î",
  acirc: "â",
  ecirc: "ê",
  uuml: "ü",
  ouml: "ö",
  auml: "ä",
  deg: "°",
  euro: "€",
  laquo: "«",
  raquo: "»",
  bull: "•",
  middot: "·",
  copy: "©",
};

/** Nettoie un extrait HTML renvoyé par les APIs d'emploi. */
export function cleanJobText(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  const withoutBlocks = value
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|li|div|h[1-6]|tr)>/gi, " ")
    .replace(/<[^>]+>/g, " ");

  const decoded = withoutBlocks
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : " ";
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : " ";
    })
    .replace(/&([a-z]+);/gi, (match, name: string) => HTML_ENTITIES[name.toLowerCase()] ?? match);

  return decoded.replace(/\s+/g, " ").trim();
}

function truncate(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

/** Convertit un montant Careerjet en salaire mensuel. */
export function toMonthlySalary(amount: number, salaryType: string): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }

  switch (salaryType.toUpperCase()) {
    case "Y":
      return Math.round(amount / 12);
    case "M":
      return Math.round(amount);
    case "W":
      return Math.round((amount * 52) / 12);
    case "D":
      return Math.round(amount * 22);
    case "H":
      return Math.round(amount * 176);
    default:
      return Math.round(amount);
  }
}

export function parseCareerjetDate(value: unknown): string {
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }

  return new Date().toISOString().slice(0, 10);
}

export function inferContractType(text: string): string {
  const normalized = normalizeText(text);

  if (/\b(stage|stagiaire|internship|intern)\b/.test(normalized)) {
    return "Stage";
  }
  if (/\b(alternance|apprentissage)\b/.test(normalized)) {
    return "Alternance";
  }
  if (/\b(cdd|contrat a duree determinee|temporary|interim)\b/.test(normalized)) {
    return "CDD";
  }
  if (/\b(freelance|independant|mission ponctuelle)\b/.test(normalized)) {
    return "Freelance";
  }
  if (/\b(temps partiel|part[- ]time)\b/.test(normalized)) {
    return "Temps partiel";
  }

  return "CDI";
}

export function inferLevel(text: string): string {
  const normalized = normalizeText(text);

  if (
    /\b(senior|confirme|experimente|lead|principal|manager|responsable|directeur|expert)\b/.test(
      normalized
    ) ||
    /\b([5-9]|1[0-9])\s*(ans|annees?)\b/.test(normalized)
  ) {
    return "Senior";
  }

  if (
    /\b(junior|debutant|stagiaire|stage|jeune diplome|jeune diplomee)\b/.test(normalized) ||
    /\b([0-2])\s*(ans|annees?)\b/.test(normalized)
  ) {
    return "Junior";
  }

  return "Mid";
}

function cleanUrl(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function toNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number(value.replace(",", "."));
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return 0;
}

/**
 * Transforme une offre brute Careerjet au format interne Smart CV.
 * Exporté pour être testé unitairement sans appel réseau.
 */
export function mapCareerjetJob(raw: CareerjetRawJob): ExternalJob | null {
  const title = truncate(cleanJobText(raw.title), 140);
  if (!title) {
    return null;
  }

  const company = truncate(cleanJobText(raw.company), 120) || "Entreprise";
  const description = truncate(cleanJobText(raw.description), 480);
  const locations = cleanJobText(raw.locations);
  const wilaya = extractWilaya(locations) ?? (locations || "Algérie");
  const salaryType = typeof raw.salary_type === "string" ? raw.salary_type : "M";
  const currency =
    (typeof raw.salary_currency_code === "string" && raw.salary_currency_code.trim()) || "DZD";
  const rawMin = toMonthlySalary(toNumber(raw.salary_min), salaryType);
  const rawMax = toMonthlySalary(toNumber(raw.salary_max), salaryType);
  const salaryMin = rawMin > 0 ? rawMin : rawMax;
  const salaryMax = rawMax > 0 ? rawMax : rawMin;
  const skills = extractSkills(`${title} ${description}`, 6);
  const category =
    detectDomain([title, description, skills.join(" "), company].join(" ")) ?? "autre";
  const externalId =
    typeof raw.job_id === "string" && raw.job_id.trim()
      ? raw.job_id.trim()
      : (cleanUrl(raw.url) ?? `${title}-${company}`);

  return {
    externalId,
    title,
    company,
    wilaya,
    contract_type: inferContractType(`${title} ${description}`),
    level: inferLevel(`${title} ${description}`),
    salary_min: salaryMin,
    salary_max: salaryMax,
    currency: currency.toUpperCase(),
    skills,
    description,
    source: "careerjet",
    url: cleanUrl(raw.url),
    posted_at: parseCareerjetDate(raw.date),
    category,
  };
}

export interface FetchCareerjetOptions {
  config?: CareerjetConfig;
  fetchImpl?: typeof fetch;
}

/** Interroge l'API Careerjet et retourne des offres normalisées. */
export async function fetchCareerjetJobs(
  query: ExternalJobQuery = {},
  options: FetchCareerjetOptions = {}
): Promise<ExternalJobPage> {
  const config = options.config ?? getCareerjetConfig();
  if (!config) {
    throw new JobSourceError(
      "CAREERJET_API_KEY manquant : ajoutez la clé API dans les variables d'environnement.",
      503,
      "not_configured"
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const pageSize = Math.min(Math.max(1, Math.trunc(query.pageSize ?? 50)), 100);
  const page = Math.min(Math.max(1, Math.trunc(query.page ?? 1)), 10);
  const params = new URLSearchParams({
    locale_code: config.locale,
    page: String(page),
    page_size: String(pageSize),
    sort: query.sort ?? "date",
    user_ip: config.userIp,
    user_agent: config.userAgent,
  });

  if (query.keywords?.trim()) {
    params.set("keywords", query.keywords.trim());
  }
  if (query.location?.trim()) {
    params.set("location", query.location.trim());
  }
  if (config.affid) {
    params.set("affid", config.affid);
  }

  const url = `${config.apiUrl}/query?${params.toString()}`;
  const authorization = `Basic ${Buffer.from(`${config.apiKey}:`, "utf8").toString("base64")}`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Authorization: authorization,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur réseau inconnue";
    throw new JobSourceError(`Careerjet injoignable : ${message}`, 502, "network_error");
  }

  if (!response.ok) {
    let detail = "";
    try {
      const body = (await response.json()) as { message?: string; type?: string };
      detail = [body.type, body.message].filter(Boolean).join(" — ");
    } catch {
      detail = (await response.text().catch(() => "")).slice(0, 200);
    }

    if (response.status === 402) {
      throw new JobSourceError(
        "Budget d'appels Careerjet épuisé (402). Vérifiez votre quota ou rechargez votre clé.",
        402,
        "budget_exhausted"
      );
    }
    if (response.status === 400) {
      throw new JobSourceError(
        `Requête Careerjet invalide (400)${detail ? ` : ${detail}` : ""}. Vérifiez CAREERJET_LOCALE (ex. fr_DZ).`,
        400,
        "bad_request"
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new JobSourceError(
        "Clé API Careerjet refusée (401/403). Vérifiez CAREERJET_API_KEY.",
        502,
        "unauthorized"
      );
    }

    throw new JobSourceError(
      `Erreur Careerjet (${response.status})${detail ? ` : ${detail}` : ""}`,
      502,
      "upstream_error"
    );
  }

  let payload: CareerjetRawResponse;
  try {
    payload = (await response.json()) as CareerjetRawResponse;
  } catch {
    throw new JobSourceError("Réponse Careerjet illisible (JSON invalide).", 502, "bad_payload");
  }

  const rawJobs = Array.isArray(payload.jobs) ? (payload.jobs as CareerjetRawJob[]) : [];
  const jobs = rawJobs
    .map(mapCareerjetJob)
    .filter((job): job is ExternalJob => job !== null);

  const hits = Number.isFinite(Number(payload.hits)) ? Number(payload.hits) : jobs.length;
  const pages = Number.isFinite(Number(payload.pages)) ? Number(payload.pages) : 1;
  const message = typeof payload.message === "string" ? payload.message : undefined;

  return { jobs, hits, pages, message };
}
