import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { BadgeCheck, BriefcaseBusiness, Eye, Sparkles, Target, TrendingUp } from "lucide-react";
import QRCode from "qrcode";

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
import { getPublicProfileByToken, type PublicProfile } from "@/lib/public-profile";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type PageProps = { params: { token: string } };

function getLocale(): Locale {
  const cookieLocale = cookies().get("smartcv_locale")?.value;
  return isLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE;
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function scoreColor(score: number) {
  if (score >= 80) return "text-emerald-500";
  if (score >= 60) return "text-cyan-500";
  return "text-amber-500";
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const profile = await getPublicProfileByToken(params.token);
  if (!profile) {
    return { title: "Profil introuvable · Smart CV", robots: { index: false, follow: false } };
  }

  const title = `${profile.displayName} — ${profile.targetRole ?? profile.level} · Smart CV`;
  const description = `${profile.level} · Score CV ${profile.score}/100 · ${profile.skills
    .slice(0, 6)
    .join(", ")}`;

  return {
    title,
    description,
    openGraph: { title, description, type: "profile" },
    twitter: { card: "summary", title, description },
    // Profils partagés par lien / QR code : on évite l'indexation publique.
    robots: { index: false, follow: false },
  };
}

function ScoreBar({ value }: { value: number }) {
  return (
    <div className="h-2 w-full rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500"
        style={{ width: `${Math.max(4, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export default async function PublicProfilePage({ params }: PageProps) {
  const locale = getLocale();
  const t = (key: TranslationKey, vars?: Record<string, string | number>) =>
    translate(locale, key, vars);

  const profile: PublicProfile | null = await getPublicProfileByToken(params.token, {
    incrementViews: true,
  });

  if (!profile) {
    return (
      <div dir={getDirection(locale)} className="mx-auto max-w-xl py-16">
        <Card className="rounded-2xl border-border/70 bg-card/85 text-center shadow-sm">
          <CardHeader>
            <CardTitle>{t("public.notFound")}</CardTitle>
            <CardDescription>Smart CV Matcher DZ</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/" className={cn(buttonVariants(), "rounded-xl")}>
              {t("nav.home")}
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
    "https://smart-cv-tau-olive.vercel.app";
  const profileUrl = `${siteUrl}/p/${profile.token}`;
  const qr = await QRCode.toDataURL(profileUrl, {
    width: 480,
    margin: 1,
    color: { dark: "#0f172a", light: "#ffffff" },
  });

  return (
    <div dir={getDirection(locale)} className="mx-auto max-w-4xl space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-indigo-400/30 bg-slate-950 p-6 text-slate-100 shadow-[0_16px_50px_rgba(2,6,23,0.45)] md:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_15%,rgba(99,102,241,0.32),transparent_38%),radial-gradient(circle_at_85%_0%,rgba(14,165,233,0.24),transparent_40%)]" />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="flex size-20 items-center justify-center rounded-full border border-slate-600 bg-slate-900 text-2xl font-semibold text-indigo-200">
              {initials(profile.displayName)}
            </div>
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
                <BadgeCheck className="size-3.5" /> {t("public.verified")}
              </p>
              <h1 className="text-3xl font-bold">{profile.displayName}</h1>
              <p className="text-sm text-slate-300">
                {profile.targetRole ?? profile.level} · Algeria
              </p>
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                <Eye className="size-3.5" /> {profile.views} {t("public.views")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-5">
            <div className="text-center">
              <p className={cn("text-5xl font-bold", scoreColor(profile.score))}>
                {profile.score}
              </p>
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {t("public.score")}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        <Card className="rounded-2xl border-border/70 bg-card/85 shadow-sm md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <TrendingUp className="size-5 text-indigo-500" /> {t("public.skills")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {profile.skills.length > 0 ? (
              profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full border border-border/70 bg-muted/60 px-3 py-1 text-sm"
                >
                  {skill}
                </span>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/70 bg-card/85 shadow-sm">
          <CardHeader className="items-center text-center">
            <CardTitle className="text-base">{t("profile.qrHint")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qr}
              alt={t("profile.qrHint")}
              width={176}
              height={176}
              className="rounded-xl border border-border/70 bg-white p-2"
            />
            <p className="break-all text-center text-[11px] text-muted-foreground">{profileUrl}</p>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        <Card className="rounded-2xl border-border/70 bg-card/85 shadow-sm md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <BriefcaseBusiness className="size-5 text-indigo-500" /> {t("public.topMatches")}
            </CardTitle>
            <CardDescription>{profile.level}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {profile.topMatches.length > 0 ? (
              profile.topMatches.map((match) => (
                <div key={`${match.company}-${match.title}`} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-medium">{match.title}</p>
                      <p className="text-xs text-muted-foreground">{match.company}</p>
                    </div>
                    <span className="font-semibold text-indigo-500">{match.score}%</span>
                  </div>
                  <ScoreBar value={match.score} />
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/70 bg-card/85 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Target className="size-5 text-indigo-500" /> {t("public.level")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("public.level")}</span>
              <span className="font-semibold">{profile.level}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("public.targetRole")}</span>
              <span className="font-semibold">{profile.targetRole ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("public.publishedOn")}</span>
              <span className="font-semibold">
                {new Date(profile.updatedAt).toLocaleDateString(locale)}
              </span>
            </div>
            <p className="pt-2 text-xs text-muted-foreground">{t("public.anonymized")}</p>
          </CardContent>
        </Card>
      </section>

      {profile.summary ? (
        <section className="rounded-2xl border border-border/70 bg-card/70 p-5 text-sm leading-relaxed text-muted-foreground">
          {profile.summary}
        </section>
      ) : null}

      <section className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-5 py-5 text-center">
        <Sparkles className="size-5 text-primary" />
        <p className="font-medium">{t("public.cta")}</p>
        <Link href="/" className={cn(buttonVariants({ size: "sm" }), "rounded-xl")}>
          Smart CV Matcher DZ
        </Link>
      </section>
    </div>
  );
}
