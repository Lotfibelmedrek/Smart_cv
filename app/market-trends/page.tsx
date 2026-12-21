import Link from "next/link";
import { cookies } from "next/headers";
import {
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  Building2,
  Lightbulb,
  MapPin,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { PageTransition } from "@/components/layout/PageTransition";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DEFAULT_LOCALE,
  getDirection,
  isLocale,
  translate,
  type Locale,
  type TranslationKey,
} from "@/lib/i18n";
import { getDomain, getDomainLabel } from "@/lib/domains";
import { getMarketStats } from "@/lib/jobs-store";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function resolveLocale(): Locale {
  const cookieLocale = cookies().get("smartcv_locale")?.value;
  return isLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE;
}

export default async function MarketTrendsPage() {
  const locale = resolveLocale();
  const dir = getDirection(locale);
  const t = (key: TranslationKey, vars?: Record<string, string | number>) =>
    translate(locale, key, vars);

  const stats = await getMarketStats();
  const maxSkillCount = Math.max(1, ...stats.top_skills.map((item) => item.count));
  const maxWilayaCount = Math.max(1, ...stats.wilayas.map((item) => item.count));
  const maxDomainCount = Math.max(1, ...stats.domains.map((item) => item.count));
  const topDomain = stats.domains[0];
  const maxSalary = Math.max(1, ...stats.salary_by_level.map((item) => item.max));
  const topSkill = stats.top_skills[0];
  const topWilaya = stats.wilayas[0];
  const topCompany = stats.top_companies[0];
  const topLevel = stats.levels.slice().sort((a, b) => b.count - a.count)[0];

  const localeTag = locale === "ar" ? "ar-DZ" : locale === "en" ? "en-GB" : "fr-FR";
  const numberFormatter = new Intl.NumberFormat(localeTag, { maximumFractionDigits: 0 });
  const formatDzd = (value: number) => `${numberFormatter.format(value)} DZD`;

  const updatedAt = new Date(stats.updated_at).toLocaleDateString(localeTag, {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const insight = [
    topDomain
      ? locale === "ar"
        ? `قطاع ${getDomainLabel(topDomain.category, locale)} يتصدر بـ ${topDomain.count} عرضًا (${topDomain.share}%).`
        : locale === "en"
          ? `${getDomainLabel(topDomain.category, locale)} leads with ${topDomain.count} offers (${topDomain.share}%).`
          : `Le secteur ${getDomainLabel(topDomain.category, locale)} arrive en tête avec ${topDomain.count} offres (${topDomain.share} %).`
      : "",
    topSkill
      ? locale === "ar"
        ? `${topSkill.skill} في المقدمة وتظهر في ${topSkill.share}% من العروض.`
        : locale === "en"
          ? `${topSkill.skill} leads and appears in ${topSkill.share}% of offers.`
          : `${topSkill.skill} arrive en tête et apparaît dans ${topSkill.share} % des offres.`
      : "",
    topWilaya
      ? locale === "ar"
        ? `${topWilaya.label} تضم ${topWilaya.count} عرضًا من أصل ${stats.total_jobs} بمتوسط راتب ${formatDzd(topWilaya.avg_salary)}.`
        : locale === "en"
          ? `${topWilaya.label} concentrates ${topWilaya.count} of ${stats.total_jobs} offers, with an average salary of ${formatDzd(topWilaya.avg_salary)}.`
          : `${topWilaya.label} concentre ${topWilaya.count} offres sur ${stats.total_jobs}, avec un salaire moyen de ${formatDzd(topWilaya.avg_salary)}.`
      : "",
    topLevel
      ? locale === "ar"
        ? `الملفات ${topLevel.label} هي الأكثر طلبًا حاليًا.`
        : locale === "en"
          ? `${topLevel.label} profiles are currently the most sought after.`
          : `Les profils ${topLevel.label} sont les plus recherchés actuellement.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div dir={dir}>
      <PageTransition className="space-y-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">
              {t("market.titleA")} <span className="text-primary">{t("market.titleB")}</span>
            </h1>
            <p className="mt-1 max-w-3xl text-muted-foreground">
              {t("market.subtitle", { count: stats.total_jobs })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-border/70 bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              {t("market.updated", { date: updatedAt })}
            </span>
            <Link href="/jobs" className={cn(buttonVariants(), "rounded-xl")}>
              {t("market.viewJobs")}
              <ArrowUpRight className="ms-1.5 size-4" />
            </Link>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardContent className="pt-6">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                <BriefcaseBusiness className="size-4" /> {t("market.statOffers")}
              </p>
              <p className="mt-3 text-3xl font-bold">{stats.total_jobs}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("market.inWilayas", { count: stats.wilayas.length })} ·{" "}
                {t("market.inDomains", { count: stats.domains.length })}
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardContent className="pt-6">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                <Building2 className="size-4" /> {t("market.statCompanies")}
              </p>
              <p className="mt-3 text-3xl font-bold">{stats.total_companies}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {topCompany
                  ? t("market.recruitsMost", {
                      company: topCompany.company,
                      count: topCompany.count,
                    })
                  : "—"}
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardContent className="pt-6">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                <Wallet className="size-4" /> {t("market.statSalary")}
              </p>
              <p className="mt-3 text-3xl font-bold">{numberFormatter.format(stats.avg_salary)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("market.avgSalaryHint")}</p>
            </CardContent>
          </Card>

          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardContent className="pt-6">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                <TrendingUp className="size-4" /> {t("market.statTopSkill")}
              </p>
              <p className="mt-3 text-3xl font-bold">{topSkill?.skill ?? "—"}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {topSkill ? t("market.demandedIn", { share: topSkill.share }) : ""}
              </p>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <BarChart3 className="size-5 text-primary" />
                    {t("market.topSkills")}
                  </CardTitle>
                  <CardDescription>
                    {t("market.topSkillsDesc", { count: stats.total_jobs })}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {stats.top_skills.slice(0, 14).map((item, index) => (
                <div key={item.skill} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 font-medium">
                      <span className="w-5 text-end text-xs text-muted-foreground">
                        {index + 1}.
                      </span>
                      {item.skill}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {item.count} · {item.share} %
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        index < 3 ? "bg-primary" : "bg-primary/50"
                      )}
                      style={{ width: `${Math.max(6, (item.count / maxSkillCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
              <CardHeader>
                <CardTitle className="text-xl">{t("market.salaryLevel")}</CardTitle>
                <CardDescription>{t("market.salaryLevelDesc")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {stats.salary_by_level.map((item) => (
                  <div key={item.level} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">{item.level}</span>
                      <span className="text-xs text-muted-foreground">
                        {numberFormatter.format(item.min)} – {numberFormatter.format(item.max)}{" "}
                        DZD
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.max(6, (item.max / maxSalary) * 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t("market.median")} :{" "}
                      <span className="font-semibold text-foreground">
                        {formatDzd(item.median)}
                      </span>
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="rounded-xl border-cyan-500/35 bg-cyan-500/10">
              <CardContent className="pt-6">
                <p className="flex items-center gap-2 text-sm font-semibold text-cyan-700 dark:text-cyan-300">
                  <Lightbulb className="size-4" /> {t("market.insight")}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">{insight}</p>
              </CardContent>
            </Card>
          </div>
        </section>

        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">{t("market.domains")}</CardTitle>
            <CardDescription>{t("market.domainsDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {stats.domains.map((item) => (
              <div key={item.category} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium">
                    {getDomain(item.category)?.emoji ?? "💼"} {getDomainLabel(item.category, locale)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {item.count} {t("common.offers")} · {item.share} % ·{" "}
                    {numberFormatter.format(item.avg_salary)} DZD
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${Math.max(6, (item.count / maxDomainCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <section className="grid gap-4 xl:grid-cols-3">
          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm xl:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl">
                <MapPin className="size-5 text-primary" />
                {t("market.wilayas")}
              </CardTitle>
              <CardDescription>{t("market.wilayasDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {stats.wilayas.map((item) => (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{item.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.count} {t("common.offers")} · {numberFormatter.format(item.salary_min)}{" "}
                      – {numberFormatter.format(item.salary_max)} DZD
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-sky-500"
                      style={{ width: `${Math.max(6, (item.count / maxWilayaCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
              <CardHeader>
                <CardTitle className="text-xl">{t("market.topRecruiters")}</CardTitle>
                <CardDescription>{t("market.topRecruitersDesc")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {stats.top_companies.map((item, index) => (
                  <div
                    key={item.company}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/35 px-3 py-2 text-sm"
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex size-6 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                        {index + 1}
                      </span>
                      <span className="font-medium">{item.company}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {item.count} {t("common.offers")}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
              <CardHeader>
                <CardTitle className="text-xl">{t("market.contracts")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {stats.contracts.map((item) => (
                  <span
                    key={item.label}
                    className="rounded-full border border-border/70 bg-muted/60 px-3 py-1 text-sm"
                  >
                    {item.label} <span className="font-semibold text-primary">{item.count}</span>
                  </span>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-xl">{t("market.latest")}</CardTitle>
                  <CardDescription>{t("market.latestDesc")}</CardDescription>
                </div>
                <Link
                  href="/jobs"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary"
                >
                  {t("common.viewAll")} <ArrowUpRight className="size-3.5" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {stats.recent_jobs.map((job) => (
                <Link
                  key={job.id}
                  href={`/tailor?job=${job.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/35 px-3 py-2.5 text-sm transition-colors hover:border-primary/40 hover:bg-muted/60"
                >
                  <span>
                    <span className="font-medium">{job.title}</span>
                    <span className="text-muted-foreground"> · {job.company}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {job.wilaya} · {job.level} · {getDomainLabel(job.category, locale)}
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardHeader>
              <CardTitle className="text-xl">{t("market.levelSplit")}</CardTitle>
              <CardDescription>{t("market.levelSplitDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {stats.levels.map((item) => (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{item.label}</span>
                    <span className="text-muted-foreground">
                      {item.count} {t("common.offers")}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-violet-500"
                      style={{
                        width: `${
                          stats.total_jobs > 0
                            ? Math.max(6, (item.count / stats.total_jobs) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>
      </PageTransition>
    </div>
  );
}
