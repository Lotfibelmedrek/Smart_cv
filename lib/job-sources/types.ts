import type { DomainId } from "@/lib/domains";

/**
 * Offre normalisée issue d'une source externe (Careerjet, Emploitic, etc.).
 * Le format est aligné sur la table `smartcv_jobs` pour un upsert direct.
 */
export interface ExternalJob {
  externalId: string;
  title: string;
  company: string;
  wilaya: string;
  contract_type: string;
  level: string;
  /** Salaire mensuel minimum (converti en base mensuelle). */
  salary_min: number;
  /** Salaire mensuel maximum (converti en base mensuelle). */
  salary_max: number;
  currency: string;
  skills: string[];
  description: string;
  source: string;
  url: string | null;
  /** Date de publication au format YYYY-MM-DD. */
  posted_at: string;
  category: DomainId;
}

export interface ExternalJobQuery {
  keywords?: string;
  location?: string;
  page?: number;
  pageSize?: number;
  sort?: "date" | "relevance" | "salary";
}

export interface ExternalJobPage {
  jobs: ExternalJob[];
  hits: number;
  pages: number;
  message?: string;
}

export class JobSourceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 502, code = "source_error") {
    super(message);
    this.name = "JobSourceError";
    this.status = status;
    this.code = code;
  }
}
