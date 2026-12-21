"use client";

import Link from "next/link";
import {
  BriefcaseBusiness,
  Building2,
  MapPin,
  Search,
  Sparkles,
  Target,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useI18n } from "@/components/i18n-provider";
import { PageTransition } from "@/components/layout/PageTransition";
import { SkillBadge } from "@/components/ui/SkillBadge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDomain, getDomainLabel } from "@/lib/domains";
import { normalizeText } from "@/lib/embeddings";
import { cn } from "@/lib/utils";

type Job = {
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
  source?: string;
  url: string | null;
  posted_at: string;
  category: string;
};

type JobFilters = {
  wilayas: string[];
  levels: string[];
  contracts: string[];
  categories?: string[];
};

type MatchInfo = {
  match_score: number;
  semantic_score: number;
  skills_match: string[];
  skills_missing: string[];
  comment: string;
};

type CandidateProfile = {
  skills: string[];
  level: string;
  targetRole?: string;
  summary?: string;
  experienceYears?: number;
};

type CVResultLike = {
  candidate?: {
    skills?: string[];
    level?: string;
    summary?: string;
    experience_years?: number;
  };
  matches?: Array<{ title?: string }>;
};

const ALL = "all";
const currencyFormatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

function formatSalary(min: number, max: number, currency: string, unknownLabel = "—") {
  if (min <= 0 && max <= 0) {
    return unknownLabel;
  }
  return `${currencyFormatter.format(min)} – ${currencyFormatter.format(max)} ${currency}`;
}

function sourceLabel(source?: string) {
  if (!source || source === "seed") {
    return null;
  }
  if (source === "careerjet") {
    return "Careerjet";
  }
  return source.charAt(0).toUpperCase() + source.slice(1);
}

function profileFromResult(result: CVResultLike, targetRole?: string): CandidateProfile | null {
  const candidate = result?.candidate;

  if (!candidate || !Array.isArray(candidate.skills) || candidate.skills.length === 0) {
    return null;
  }

  return {
    skills: candidate.skills,
    level: candidate.level ?? "Junior",
    summary: candidate.summary,
    experienceYears: candidate.experience_years,
    targetRole: targetRole ?? result.matches?.[0]?.title,
  };
}

async function loadCandidate(): Promise<CandidateProfile | null> {
  try {
    const raw = sessionStorage.getItem("cv_result");
    if (raw) {
      const profile = profileFromResult(JSON.parse(raw) as CVResultLike);
      if (profile) {
        return profile;
      }
    }
  } catch {
    // Ignore invalid session storage payloads.
  }

  try {
    const response = await fetch("/api/history?limit=1", { cache: "no-store" });
    if (!response.ok) {
      return null;
    }

    const entries = (await response.json()) as Array<{
      result?: CVResultLike;
      topMatch?: { role?: string } | null;
    }>;

    const first = Array.isArray(entries) ? entries[0] : null;
    if (!first?.result) {
      return null;
    }

    return profileFromResult(first.result, first.topMatch?.role);
  } catch {
    return null;
  }
}

function matchTone(score: number) {
  if (score >= 75) {
    return "border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }

  if (score >= 50) {
    return "border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300";
  }

  return "border-slate-300/60 bg-slate-500/10 text-slate-600 dark:text-slate-300";
}

export default function JobsPage() {
  const { t, locale } = useI18n();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [filters, setFilters] = useState<JobFilters>({
    wilayas: [],
    levels: [],
    contracts: [],
    categories: [],
  });
  const [matches, setMatches] = useState<Record<number, MatchInfo>>({});
  const [candidate, setCandidate] = useState<CandidateProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMatching, setIsMatching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [wilaya, setWilaya] = useState(ALL);
  const [level, setLevel] = useState(ALL);
  const [contract, setContract] = useState(ALL);
  const [category, setCategory] = useState(ALL);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [jobsResponse, profile] = await Promise.all([
          fetch("/api/jobs?limit=200", { cache: "no-store" }),
          loadCandidate(),
        ]);

        if (!jobsResponse.ok) {
          throw new Error("jobs.error");
        }

        const payload = (await jobsResponse.json()) as {
          jobs: Job[];
          filters: JobFilters;
        };

        if (cancelled) {
          return;
        }

        setJobs(payload.jobs ?? []);
        setFilters(
          payload.filters ?? {
            wilayas: [],
            levels: ["Junior", "Mid", "Senior"],
            contracts: [],
            categories: [],
          }
        );
        setCandidate(profile);
        setIsLoading(false);

        if (profile) {
          setIsMatching(true);
          try {
            const matchResponse = await fetch("/api/jobs/match", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                skills: profile.skills,
                level: profile.level,
                targetRole: profile.targetRole,
                summary: profile.summary,
                experienceYears: profile.experienceYears,
                limit: 60,
              }),
            });

            if (matchResponse.ok) {
              const matchPayload = (await matchResponse.json()) as {
                matches: Array<Job & MatchInfo>;
              };

              if (!cancelled) {
                const map: Record<number, MatchInfo> = {};
                for (const match of matchPayload.matches ?? []) {
                  map[match.id] = {
                    match_score: match.match_score,
                    semantic_score: match.semantic_score,
                    skills_match: match.skills_match,
                    skills_missing: match.skills_missing,
                    comment: match.comment,
                  };
                }
                setMatches(map);
              }
            }
          } catch {
            // Matching is an enhancement: keep the list usable without it.
          } finally {
            if (!cancelled) {
              setIsMatching(false);
            }
          }
        }
      } catch {
        if (!cancelled) {
          setError("jobs.error");
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  const hasActiveFilters =
    query.trim() !== "" || wilaya !== ALL || level !== ALL || contract !== ALL || category !== ALL;

  const visibleJobs = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const filtered = jobs.filter((job) => {
      if (category !== ALL && job.category !== category) {
        return false;
      }

      if (wilaya !== ALL && job.wilaya !== wilaya) {
        return false;
      }

      if (level !== ALL && job.level !== level) {
        return false;
      }

      if (contract !== ALL && job.contract_type !== contract) {
        return false;
      }

      if (normalizedQuery) {
        const haystack = normalizeText(
          [
            job.title,
            job.company,
            job.wilaya,
            job.description,
            job.skills.join(" "),
            getDomainLabel(job.category, "fr"),
            getDomainLabel(job.category, "en"),
            getDomainLabel(job.category, "ar"),
            getDomain(job.category)?.keywords.join(" ") ?? "",
          ].join(" ")
        );

        const tokens = normalizeText(normalizedQuery).split(/\s+/).filter(Boolean);
        if (!tokens.every((token) => haystack.includes(token))) {
          return false;
        }
      }

      return true;
    });

    return filtered.sort((a, b) => {
      const scoreA = matches[a.id]?.match_score ?? -1;
      const scoreB = matches[b.id]?.match_score ?? -1;

      if (scoreA !== scoreB) {
        return scoreB - scoreA;
      }

      return b.posted_at.localeCompare(a.posted_at);
    });
  }, [jobs, query, wilaya, level, contract, category, matches]);

  const totalCompanies = useMemo(() => new Set(jobs.map((job) => job.company)).size, [jobs]);

  const averageSalary = useMemo(() => {
    if (jobs.length === 0) {
      return 0;
    }

    const total = jobs.reduce((sum, job) => sum + (job.salary_min + job.salary_max) / 2, 0);
    return Math.round(total / jobs.length);
  }, [jobs]);

  function resetFilters() {
    setQuery("");
    setWilaya(ALL);
    setLevel(ALL);
    setContract(ALL);
    setCategory(ALL);
  }

  return (
    <PageTransition className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t("jobs.title")}</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            {t("jobs.subtitle", { count: jobs.length })}
          </p>
        </div>

        {candidate ? (
          <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
            <Target className="size-4" />
            {isMatching ? t("jobs.matchingLoading") : t("jobs.matchingOn")}
          </span>
        ) : (
          <Link
            href="/upload"
            className={cn(buttonVariants({ variant: "default" }), "rounded-xl")}
          >
            <Sparkles className="me-2 size-4" />
            {t("jobs.analyzeCta")}
          </Link>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardContent className="flex items-center gap-3 pt-6">
            <span className="rounded-xl bg-primary/10 p-2 text-primary">
              <BriefcaseBusiness className="size-5" />
            </span>
            <div>
              <p className="text-2xl font-bold">{jobs.length}</p>
              <p className="text-xs text-muted-foreground">{t("jobs.statOffers")}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardContent className="flex items-center gap-3 pt-6">
            <span className="rounded-xl bg-primary/10 p-2 text-primary">
              <Building2 className="size-5" />
            </span>
            <div>
              <p className="text-2xl font-bold">{totalCompanies}</p>
              <p className="text-xs text-muted-foreground">{t("jobs.statCompanies")}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardContent className="flex items-center gap-3 pt-6">
            <span className="rounded-xl bg-primary/10 p-2 text-primary">
              <Wallet className="size-5" />
            </span>
            <div>
              <p className="text-2xl font-bold">{currencyFormatter.format(averageSalary)}</p>
              <p className="text-xs text-muted-foreground">{t("jobs.statSalary")}</p>
            </div>
          </CardContent>
        </Card>
      </section>

      <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
        <CardContent className="grid gap-3 pt-6 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto]">
          <label className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("jobs.searchPlaceholder")}
              className="h-10 w-full rounded-xl border border-border/70 bg-background ps-9 pe-3 text-sm outline-none focus:border-primary"
            />
          </label>

          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="h-10 rounded-xl border border-border/70 bg-background px-3 text-sm outline-none focus:border-primary"
            aria-label={t("jobs.filterCategory")}
          >
            <option value={ALL}>{t("jobs.allCategories")}</option>
            {(filters.categories ?? []).map((item) => {
              const domain = getDomain(item);
              return (
                <option key={item} value={item}>
                  {domain ? `${domain.emoji} ${domain[locale]}` : getDomainLabel(item, locale)}
                </option>
              );
            })}
          </select>

          <select
            value={wilaya}
            onChange={(event) => setWilaya(event.target.value)}
            className="h-10 rounded-xl border border-border/70 bg-background px-3 text-sm outline-none focus:border-primary"
            aria-label={t("jobs.filterWilaya")}
          >
            <option value={ALL}>{t("jobs.allWilayas")}</option>
            {filters.wilayas.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            value={level}
            onChange={(event) => setLevel(event.target.value)}
            className="h-10 rounded-xl border border-border/70 bg-background px-3 text-sm outline-none focus:border-primary"
            aria-label={t("jobs.filterLevel")}
          >
            <option value={ALL}>{t("jobs.allLevels")}</option>
            {filters.levels.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            value={contract}
            onChange={(event) => setContract(event.target.value)}
            className="h-10 rounded-xl border border-border/70 bg-background px-3 text-sm outline-none focus:border-primary"
            aria-label={t("jobs.filterContract")}
          >
            <option value={ALL}>{t("jobs.allContracts")}</option>
            {filters.contracts.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-10 rounded-xl",
              !hasActiveFilters && "opacity-50"
            )}
          >
            <X className="me-2 size-4" />
            {t("common.reset")}
          </button>
        </CardContent>
      </Card>

      {error ? (
        <Card className="rounded-xl border-red-400/40 bg-red-500/5">
          <CardContent className="pt-6 text-sm text-red-600 dark:text-red-300">
            {t("jobs.error")}
          </CardContent>
        </Card>
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-64 animate-pulse rounded-xl bg-muted/60" />
          ))}
        </div>
      ) : visibleJobs.length === 0 ? (
        <Card className="rounded-xl border-border/70 bg-card/80">
          <CardHeader>
            <CardTitle>{t("jobs.emptyTitle")}</CardTitle>
            <CardDescription>{t("jobs.emptyDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <button
              type="button"
              onClick={resetFilters}
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              {t("jobs.showAll")}
            </button>
          </CardContent>
        </Card>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {visibleJobs.map((job) => {
            const match = matches[job.id];
            const isTopMatch = Boolean(match && match.match_score >= 75);

            return (
              <Card
                key={job.id}
                className={cn(
                  "flex flex-col rounded-xl border-border/70 bg-card/80 shadow-sm transition-colors",
                  isTopMatch && "border-emerald-400/50"
                )}
              >
                <CardHeader className="space-y-3 pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-lg leading-tight">{job.title}</CardTitle>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">{job.company}</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" /> {job.wilaya}
                        </span>
                      </p>
                    </div>

                    {match ? (
                      <div
                        className={cn(
                          "shrink-0 rounded-xl border px-2.5 py-1 text-center",
                          matchTone(match.match_score)
                        )}
                      >
                        <p className="text-base font-bold leading-none">{match.match_score}%</p>
                        <p className="mt-1 text-[10px] uppercase tracking-wide">
                          {t("jobs.match")}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">
                      {getDomain(job.category)?.emoji ?? "💼"} {getDomainLabel(job.category, locale)}
                    </span>
                    <span className="rounded-full bg-muted px-2.5 py-1 font-medium">{job.level}</span>
                    <span className="rounded-full bg-muted px-2.5 py-1 font-medium">
                      {job.contract_type}
                    </span>
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">
                      {formatSalary(job.salary_min, job.salary_max, job.currency, t("jobs.salaryUnknown"))}
                    </span>
                    {sourceLabel(job.source) ? (
                      <span
                        className="rounded-full border border-border px-2.5 py-1 font-medium text-muted-foreground"
                        title="Offre importée automatiquement"
                      >
                        {sourceLabel(job.source)}
                      </span>
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col gap-3 pb-5">
                  <p className="text-sm text-muted-foreground">{job.description}</p>

                  <div className="flex flex-wrap gap-1.5">
                    {job.skills.map((skill) => {
                      const isMatched = match?.skills_match.some(
                        (item) => item.toLowerCase() === skill.toLowerCase()
                      );
                      const isMissing = match?.skills_missing.some(
                        (item) => item.toLowerCase() === skill.toLowerCase()
                      );

                      return (
                        <SkillBadge
                          key={`${job.id}-${skill}`}
                          label={skill}
                          tone={isMatched ? "success" : isMissing ? "danger" : "primary"}
                        />
                      );
                    })}
                  </div>

                  {match ? (
                    <p className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
                      {match.comment}
                    </p>
                  ) : null}

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-muted-foreground">
                      {t("jobs.published")}{" "}
                      {new Date(job.posted_at).toLocaleDateString(
                        locale === "ar" ? "ar-DZ" : locale === "en" ? "en-GB" : "fr-FR"
                      )}
                    </span>

                    <div className="flex gap-2">
                      {job.url ? (
                        <a
                          href={job.url}
                          target="_blank"
                          rel="noreferrer"
                          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-xl")}
                        >
                          {t("jobs.apply")}
                        </a>
                      ) : null}
                      <Link
                        href={`/tailor?job=${job.id}`}
                        className={cn(buttonVariants({ size: "sm" }), "rounded-xl")}
                      >
                        <Sparkles className="me-1.5 size-3.5" />
                        {t("jobs.tailor")}
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </section>
      )}
    </PageTransition>
  );
}
