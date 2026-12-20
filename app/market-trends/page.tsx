import Link from "next/link";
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
import { getMarketStats } from "@/lib/jobs-store";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const numberFormatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

function formatDzd(value: number) {
  return `${numberFormatter.format(value)} DZD`;
}

export default async function MarketTrendsPage() {
  const stats = await getMarketStats();
  const maxSkillCount = Math.max(1, ...stats.top_skills.map((item) => item.count));
  const maxWilayaCount = Math.max(1, ...stats.wilayas.map((item) => item.count));
  const maxSalary = Math.max(1, ...stats.salary_by_level.map((item) => item.max));
  const topSkill = stats.top_skills[0];
  const topWilaya = stats.wilayas[0];
  const topCompany = stats.top_companies[0];
  const updatedAt = new Date(stats.updated_at).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <PageTransition className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">
            Observatoire du marché <span className="text-primary">tech algérien</span>
          </h1>
          <p className="mt-1 max-w-3xl text-muted-foreground">
            Statistiques calculées en temps réel à partir des {stats.total_jobs} offres publiées
            dans Smart CV : compétences les plus demandées, salaires par niveau et par wilaya,
            entreprises qui recrutent.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-border/70 bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
            Mis à jour le {updatedAt}
          </span>
          <Link href="/jobs" className={cn(buttonVariants(), "rounded-xl")}>
            Voir les offres
            <ArrowUpRight className="ml-1.5 size-4" />
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardContent className="pt-6">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              <BriefcaseBusiness className="size-4" /> Offres actives
            </p>
            <p className="mt-3 text-3xl font-bold">{stats.total_jobs}</p>
            <p className="mt-1 text-xs text-muted-foreground">dans {stats.wilayas.length} wilayas</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardContent className="pt-6">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              <Building2 className="size-4" /> Entreprises
            </p>
            <p className="mt-3 text-3xl font-bold">{stats.total_companies}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {topCompany ? `${topCompany.company} recrute le plus (${topCompany.count})` : "—"}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardContent className="pt-6">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              <Wallet className="size-4" /> Salaire moyen
            </p>
            <p className="mt-3 text-3xl font-bold">{numberFormatter.format(stats.avg_salary)}</p>
            <p className="mt-1 text-xs text-muted-foreground">DZD brut par mois (milieu de fourchette)</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardContent className="pt-6">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              <TrendingUp className="size-4" /> Compétence n°1
            </p>
            <p className="mt-3 text-3xl font-bold">{topSkill?.skill ?? "—"}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {topSkill ? `demandée dans ${topSkill.share} % des offres` : ""}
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
                  Compétences les plus demandées
                </CardTitle>
                <CardDescription>
                  Nombre d&apos;offres mentionnant chaque compétence (sur {stats.total_jobs} offres)
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats.top_skills.slice(0, 14).map((item, index) => (
              <div key={item.skill} className="space-y-1">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="w-5 text-right text-xs text-muted-foreground">{index + 1}.</span>
                    {item.skill}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {item.count} offres · {item.share} %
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
              <CardTitle className="text-xl">Salaires par niveau</CardTitle>
              <CardDescription>Fourchettes mensuelles brutes en DZD</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {stats.salary_by_level.map((item) => (
                <div key={item.level} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium">{item.level}</span>
                    <span className="text-xs text-muted-foreground">
                      {numberFormatter.format(item.min)} – {numberFormatter.format(item.max)} DZD
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.max(6, (item.max / maxSalary) * 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Médiane : <span className="font-semibold text-foreground">{formatDzd(item.median)}</span>
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-xl border-cyan-500/35 bg-cyan-500/10">
            <CardContent className="pt-6">
              <p className="flex items-center gap-2 text-sm font-semibold text-cyan-700 dark:text-cyan-300">
                <Lightbulb className="size-4" /> Lecture du marché
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {topSkill
                  ? `${topSkill.skill} arrive en tête et apparaît dans ${topSkill.share} % des offres. `
                  : ""}
                {topWilaya
                  ? `${topWilaya.label} concentre ${topWilaya.count} offres sur ${stats.total_jobs}, avec un salaire moyen de ${formatDzd(topWilaya.avg_salary)}. `
                  : ""}
                Les profils {stats.levels.find((item) => item.count === Math.max(...stats.levels.map((l) => l.count)))?.label.toLowerCase() ?? "junior"}{" "}
                sont les plus recherchés actuellement.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <MapPin className="size-5 text-primary" />
              Offres et salaires par wilaya
            </CardTitle>
            <CardDescription>Répartition géographique des offres publiées</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {stats.wilayas.map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{item.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {item.count} offre{item.count > 1 ? "s" : ""} · {numberFormatter.format(item.salary_min)} –{" "}
                    {numberFormatter.format(item.salary_max)} DZD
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
              <CardTitle className="text-xl">Top recruteurs</CardTitle>
              <CardDescription>Entreprises avec le plus d&apos;offres</CardDescription>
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
                    {item.count} offre{item.count > 1 ? "s" : ""}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
            <CardHeader>
              <CardTitle className="text-xl">Types de contrats</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {stats.contracts.map((item) => (
                <span
                  key={item.label}
                  className="rounded-full border border-border/70 bg-muted/60 px-3 py-1 text-sm"
                >
                  {item.label}{" "}
                  <span className="font-semibold text-primary">{item.count}</span>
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
                <CardTitle className="text-xl">Dernières offres publiées</CardTitle>
                <CardDescription>Les plus récentes du catalogue</CardDescription>
              </div>
              <Link
                href="/jobs"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary"
              >
                TOUT VOIR <ArrowUpRight className="size-3.5" />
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
                  {job.wilaya} · {job.level}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border/70 bg-card/80 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">Répartition par niveau</CardTitle>
            <CardDescription>Nombre d&apos;offres par séniorité</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {stats.levels.map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{item.label}</span>
                  <span className="text-muted-foreground">
                    {item.count} offre{item.count > 1 ? "s" : ""}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-violet-500"
                    style={{
                      width: `${stats.total_jobs > 0 ? Math.max(6, (item.count / stats.total_jobs) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </PageTransition>
  );
}
