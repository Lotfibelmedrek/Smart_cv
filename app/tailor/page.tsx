"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Download,
  FileText,
  Lightbulb,
  Mail,
  RefreshCw,
  Sparkles,
  Target,
} from "lucide-react";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

import { useI18n } from "@/components/i18n-provider";
import { PageTransition } from "@/components/layout/PageTransition";
import { SkillBadge } from "@/components/ui/SkillBadge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { downloadCoverLetterPdf, downloadTailoredCvPdf } from "@/lib/pdf-export";
import { cn } from "@/lib/utils";

type Candidate = {
  name: string;
  level: string;
  skills: string[];
  score: number;
  education: string;
  experience_years: number;
  summary: string;
  email?: string | null;
  phone?: string | null;
  linkedin?: string | null;
  github?: string | null;
};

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
};

type TailoredCv = {
  headline: string;
  summary: string;
  bullets: string[];
  keywords: string[];
  coverLetter: string;
  atsScoreBefore: number;
  atsScoreAfter: number;
  tips: string[];
};

function isCandidate(value: unknown): value is Candidate {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;
  return typeof record.name === "string" && Array.isArray(record.skills);
}

async function loadCandidate(): Promise<Candidate | null> {
  try {
    const raw = sessionStorage.getItem("cv_result");
    if (raw) {
      const parsed = JSON.parse(raw) as { candidate?: unknown };
      if (isCandidate(parsed.candidate)) {
        return parsed.candidate;
      }
    }
  } catch {
    // Ignore malformed session storage.
  }

  try {
    const response = await fetch("/api/history?limit=1", { cache: "no-store" });
    if (!response.ok) {
      return null;
    }

    const entries = (await response.json()) as Array<{ result?: { candidate?: unknown } }>;
    const candidate = Array.isArray(entries) ? entries[0]?.result?.candidate : null;
    return isCandidate(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

function TailorContent() {
  const searchParams = useSearchParams();
  const { t, locale } = useI18n();
  const requestedJobId = searchParams.get("job");
  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale === "ar" ? "ar-DZ" : locale === "en" ? "en-US" : "fr-FR", {
        maximumFractionDigits: 0,
      }),
    [locale]
  );

  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobId, setJobId] = useState<number | null>(null);
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [tailored, setTailored] = useState<TailoredCv | null>(null);
  const [llmUsed, setLlmUsed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedJob = useMemo(
    () => jobs.find((job) => job.id === jobId) ?? null,
    [jobs, jobId]
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [jobsResponse, profile] = await Promise.all([
          fetch("/api/jobs?limit=200", { cache: "no-store" }),
          loadCandidate(),
        ]);

        if (!jobsResponse.ok) {
          throw new Error("Impossible de charger les offres.");
        }

        const payload = (await jobsResponse.json()) as { jobs: Job[] };
        const list = payload.jobs ?? [];

        if (cancelled) {
          return;
        }

        setJobs(list);
        setCandidate(profile);

        const requested = Number(requestedJobId);
        if (Number.isFinite(requested) && list.some((job) => job.id === requested)) {
          setJobId(requested);
        } else if (list.length > 0) {
          setJobId(list[0].id);
        }

        setIsLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Erreur inconnue.");
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [requestedJobId]);

  const generate = useCallback(
    async (targetJobId: number, profile: Candidate) => {
      setIsGenerating(true);
      setError(null);
      setTailored(null);

      try {
        const response = await fetch("/api/cv/tailor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: targetJobId, candidate: profile }),
        });

        const payload = (await response.json()) as {
          tailored?: TailoredCv;
          llm_used?: boolean;
          error?: string;
        };

        if (!response.ok || !payload.tailored) {
          throw new Error(payload.error ?? "La génération a échoué.");
        }

        setTailored(payload.tailored);
        setLlmUsed(Boolean(payload.llm_used));
      } catch (err) {
        setError(err instanceof Error ? err.message : "La génération a échoué.");
      } finally {
        setIsGenerating(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!jobId || !candidate) {
      return;
    }

    void generate(jobId, candidate);
  }, [jobId, candidate, generate]);

  const atsGain = tailored ? tailored.atsScoreAfter - tailored.atsScoreBefore : 0;

  return (
    <PageTransition className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t("tailor.title")}</h1>
          <p className="mt-1 max-w-3xl text-muted-foreground">{t("tailor.subtitle")}</p>
        </div>

        <Link href="/jobs" className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}>
          {t("tailor.viewJobs")}
          <ArrowRight className="ms-2 size-4 rtl:rotate-180" />
        </Link>
      </section>

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted/60" />
      ) : !candidate ? (
        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardHeader>
            <CardTitle>{t("tailor.noCvTitle")}</CardTitle>
            <CardDescription>{t("tailor.noCvDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Link href="/upload" className={cn(buttonVariants(), "rounded-xl")}>
              <Sparkles className="me-2 size-4" />
              {t("tailor.analyze")}
            </Link>
            <Link
              href="/jobs"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              {t("tailor.browse")}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Target className="size-5 text-primary" />
                {t("tailor.targetTitle")}
              </CardTitle>
              <CardDescription>
                {t("tailor.targetDesc", {
                  name: candidate.name,
                  level: candidate.level,
                  years: candidate.experience_years,
                })}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={jobId ?? ""}
                  onChange={(event) => setJobId(Number(event.target.value))}
                  className="h-10 min-w-[260px] flex-1 rounded-xl border border-border/70 bg-background px-3 text-sm outline-none focus:border-primary"
                  aria-label={t("tailor.selectOffer")}
                >
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title} — {job.company} ({job.wilaya}, {job.level})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    if (jobId && candidate) {
                      void generate(jobId, candidate);
                    }
                  }}
                  disabled={isGenerating || !jobId}
                  className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-xl")}
                >
                  <RefreshCw className={cn("me-2 size-4", isGenerating && "animate-spin")} />
                  {t("tailor.regenerate")}
                </button>
              </div>

              {selectedJob ? (
                <div className="space-y-3 rounded-xl bg-muted/50 p-4">
                  <div>
                    <p className="font-semibold">
                      {selectedJob.title} · {selectedJob.company}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {selectedJob.wilaya} · {selectedJob.contract_type} · {selectedJob.level} ·{" "}
                      {currencyFormatter.format(selectedJob.salary_min)} –{" "}
                      {currencyFormatter.format(selectedJob.salary_max)} {selectedJob.currency}
                    </p>
                  </div>
                  <p className="text-sm text-muted-foreground">{selectedJob.description}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedJob.skills.map((skill) => (
                      <SkillBadge key={skill} label={skill} tone="primary" />
                    ))}
                  </div>
                </div>
              ) : null}

              {error ? (
                <p className="rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-300">
                  {error}
                </p>
              ) : null}
            </CardContent>
          </Card>

          {isGenerating ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="h-72 animate-pulse rounded-xl bg-muted/60" />
              <div className="h-72 animate-pulse rounded-xl bg-muted/60" />
            </div>
          ) : null}

          {tailored && !isGenerating ? (
            <>
              <section className="grid gap-4 sm:grid-cols-3">
                <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
                  <CardContent className="pt-6">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {t("tailor.atsBefore")}
                    </p>
                    <p className="mt-2 text-3xl font-bold">{tailored.atsScoreBefore}%</p>
                    <div className="mt-3 h-2 w-full rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-slate-400"
                        style={{ width: `${tailored.atsScoreBefore}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card className="rounded-xl border-emerald-400/40 bg-emerald-500/5 shadow-sm">
                  <CardContent className="pt-6">
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      {t("tailor.atsAfter")}
                    </p>
                    <p className="mt-2 text-3xl font-bold text-emerald-700 dark:text-emerald-300">
                      {tailored.atsScoreAfter}%
                    </p>
                    <div className="mt-3 h-2 w-full rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${tailored.atsScoreAfter}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
                  <CardContent className="pt-6">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {t("tailor.gain")}
                    </p>
                    <p className="mt-2 text-3xl font-bold text-primary">
                      +{Math.max(0, atsGain)}%
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {llmUsed ? t("tailor.aiOptimized") : t("tailor.localOptimized")}
                    </p>
                  </CardContent>
                </Card>
              </section>

              <section className="grid gap-6 lg:grid-cols-2">
                <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <FileText className="size-5 text-primary" />
                          {t("tailor.cvTitle")}
                        </CardTitle>
                        <CardDescription>{tailored.headline}</CardDescription>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedJob) {
                            downloadTailoredCvPdf(candidate, selectedJob, tailored);
                          }
                        }}
                        className={cn(buttonVariants({ size: "sm" }), "rounded-xl")}
                      >
                        <Download className="me-1.5 size-3.5" />
                        PDF
                      </button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t("tailor.profile")}
                      </p>
                      <p className="mt-1 text-muted-foreground">{tailored.summary}</p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t("tailor.strengths")}
                      </p>
                      <ul className="mt-2 list-disc space-y-1.5 ps-5 text-muted-foreground">
                        {tailored.bullets.map((bullet) => (
                          <li key={bullet}>{bullet}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t("tailor.keywords")}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {tailored.keywords.map((keyword) => (
                          <SkillBadge key={keyword} label={keyword} tone="primary" />
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
                      <p className="flex items-center gap-2 font-semibold text-foreground">
                        <Lightbulb className="size-4 text-amber-500" />
                        {t("tailor.tips")}
                      </p>
                      <ul className="mt-2 list-disc space-y-1 ps-4">
                        {tailored.tips.map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>

                <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <Mail className="size-5 text-primary" />
                          {t("tailor.coverTitle")}
                        </CardTitle>
                        <CardDescription>
                          {t("tailor.coverDesc", {
                            company: selectedJob?.company ?? "—",
                          })}
                        </CardDescription>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedJob) {
                            downloadCoverLetterPdf(candidate, selectedJob, tailored);
                          }
                        }}
                        className={cn(buttonVariants({ size: "sm" }), "rounded-xl")}
                      >
                        <Download className="me-1.5 size-3.5" />
                        PDF
                      </button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="whitespace-pre-wrap rounded-xl border border-border/60 bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground">
                      {tailored.coverLetter}
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <Link
                        href={`/interview?role=${encodeURIComponent(
                          selectedJob?.title ?? ""
                        )}&company=${encodeURIComponent(selectedJob?.company ?? "")}`}
                        className={cn(buttonVariants(), "rounded-xl")}
                      >
                        <BadgeCheck className="me-2 size-4" />
                        {t("tailor.prepareInterview")}
                      </Link>
                      <Link
                        href="/jobs"
                        className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
                      >
                        {t("tailor.changeOffer")}
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </section>
            </>
          ) : null}
        </>
      )}
    </PageTransition>
  );
}

export default function TailorPage() {
  return (
    <Suspense
      fallback={<div className="h-96 animate-pulse rounded-xl bg-muted/60" aria-hidden="true" />}
    >
      <TailorContent />
    </Suspense>
  );
}
