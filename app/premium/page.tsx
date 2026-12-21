"use client";

import { CheckCircle2, Crown, Gem, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { useI18n } from "@/components/i18n-provider";
import { PageTransition } from "@/components/layout/PageTransition";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { TranslationKey } from "@/lib/i18n";
import { PLANS, type BillingInterval, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

type Subscription = {
  plan: PlanId;
  status: "inactive" | "active" | "canceled" | "expired";
  interval: BillingInterval;
  expiresAt: string | null;
};

type StatusPayload = {
  authenticated?: boolean;
  active?: boolean;
  demoMode?: boolean;
  subscription?: Subscription;
};

const FEATURE_KEYS: TranslationKey[] = [
  "premium.feature1",
  "premium.feature2",
  "premium.feature3",
  "premium.feature4",
  "premium.feature5",
  "premium.feature6",
];

export default function PremiumPage() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [interval, setInterval] = useState<BillingInterval>("month");
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const justPaid = new URLSearchParams(window.location.search).get("success") === "1";
      // Après le retour de Chargily, le webhook peut arriver avec un léger
      // retard : on interroge le statut quelques secondes avant d'abandonner.
      const attempts = justPaid ? 6 : 1;

      for (let attempt = 0; attempt < attempts; attempt += 1) {
        try {
          const response = await fetch("/api/premium/status", { cache: "no-store" });
          const payload = (await response.json()) as StatusPayload;
          if (cancelled) {
            return;
          }
          setStatus(payload);
          if (!justPaid || payload.active) {
            return;
          }
        } catch {
          if (!cancelled && attempt === attempts - 1) {
            setStatus({ authenticated: false, demoMode: true });
          }
        }

        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }

    void load();

    const params = new URLSearchParams(window.location.search);
    if (params.get("success") === "1") {
      setMessage({ type: "success", text: "premium.success" });
    } else if (params.get("canceled") === "1") {
      setMessage({ type: "error", text: "premium.canceled" });
    }

    return () => {
      cancelled = true;
    };
  }, []);

  const activePlan = status?.active ? status.subscription?.plan ?? "free" : "free";

  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(locale === "ar" ? "ar-DZ" : "fr-DZ"),
    [locale]
  );

  async function handleChoose(plan: "pro" | "proPlus") {
    setMessage(null);

    if (!status?.authenticated) {
      router.push("/login?next=/premium");
      return;
    }

    setBusyPlan(plan);
    try {
      const response = await fetch("/api/premium/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, interval, locale }),
      });
      const payload = (await response.json()) as {
        demo?: boolean;
        checkoutUrl?: string;
        subscription?: Subscription;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? t("common.error"));
      }

      if (payload.demo && payload.subscription) {
        setStatus((previous) => ({
          ...previous,
          authenticated: true,
          active: true,
          subscription: payload.subscription,
        }));
        setMessage({ type: "success", text: "premium.success" });
        return;
      }

      if (payload.checkoutUrl) {
        window.location.href = payload.checkoutUrl;
        return;
      }

      throw new Error(t("common.error"));
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : t("common.error"),
      });
    } finally {
      setBusyPlan(null);
    }
  }

  const cards: Array<{
    id: PlanId;
    name: string;
    description: string;
    price: number;
    highlight?: boolean;
  }> = [
    {
      id: "free",
      name: t("premium.free"),
      description: t("premium.freeDesc"),
      price: 0,
    },
    ...PLANS.map((plan) => ({
      id: plan.id as PlanId,
      name: t(plan.nameKey),
      description: t(plan.descKey),
      price: interval === "year" ? plan.yearly : plan.monthly,
      highlight: plan.highlight,
    })),
  ];

  return (
    <PageTransition className="space-y-8">
      <section className="space-y-3 text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-amber-100/70 px-3 py-1 text-xs font-semibold text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
          <Crown className="size-3.5" /> {t("premium.currentPlan")}:{" "}
          {activePlan === "free" ? t("premium.free") : t(activePlan === "pro" ? "premium.pro" : "premium.proPlus")}
        </span>
        <h1 className="text-3xl font-bold sm:text-4xl">{t("premium.title")}</h1>
        <p className="mx-auto max-w-2xl text-muted-foreground">{t("premium.subtitle")}</p>

        <div className="inline-flex rounded-xl border border-border/70 bg-card/80 p-1 text-sm">
          {(["month", "year"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setInterval(option)}
              className={cn(
                "rounded-lg px-4 py-1.5 font-medium transition-colors",
                interval === option
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t(option === "month" ? "premium.month" : "premium.year")}
            </button>
          ))}
        </div>
      </section>

      {message ? (
        <div
          className={cn(
            "rounded-xl border px-4 py-3 text-sm",
            message.type === "success"
              ? "border-emerald-300/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-rose-300/50 bg-rose-500/10 text-rose-700 dark:text-rose-300"
          )}
        >
          {message.text.startsWith("premium.") ? t(message.text as TranslationKey) : message.text}
        </div>
      ) : null}

      <section className="grid gap-5 lg:grid-cols-3">
        {cards.map((card) => {
          const isCurrent =
            activePlan === card.id && (card.id === "free" || status?.active === true);

          return (
            <Card
              key={card.id}
              className={cn(
                "relative flex flex-col rounded-2xl border-border/70 bg-card/85 shadow-sm",
                card.highlight && "border-primary/50 shadow-lg ring-1 ring-primary/20"
              )}
            >
              {card.highlight ? (
                <span className="absolute -top-3 start-4 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                  <Sparkles className="me-1 inline size-3" />
                  {t("premium.choose")}
                </span>
              ) : null}

              <CardHeader>
                <div className="mb-2 inline-flex w-fit rounded-xl bg-blue-100 p-2 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                  {card.id === "free" ? <Gem className="size-5" /> : <Crown className="size-5" />}
                </div>
                <CardTitle className="text-2xl">{card.name}</CardTitle>
                <CardDescription>{card.description}</CardDescription>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col gap-5">
                <div>
                  <p className="text-4xl font-bold">
                    {numberFormatter.format(card.price)}
                    <span className="ms-1 text-base font-medium text-muted-foreground">DA</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {card.id === "free"
                      ? t("premium.freeDesc")
                      : interval === "year"
                        ? t("premium.perYear")
                        : t("premium.perMonth")}
                  </p>
                </div>

                <ul className="space-y-2 text-sm">
                  {FEATURE_KEYS.map((key) => (
                    <li key={key} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      <span>{t(key)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto space-y-3">
                  {isCurrent ? (
                    <Button type="button" variant="outline" disabled className="w-full rounded-xl">
                      {t("premium.active")}
                    </Button>
                  ) : card.id === "free" ? (
                    <Link
                      href="/upload"
                      className={cn(buttonVariants({ variant: "outline" }), "w-full rounded-xl")}
                    >
                      {t("nav.upload")}
                    </Link>
                  ) : (
                    <Button
                      type="button"
                      onClick={() => void handleChoose(card.id as "pro" | "proPlus")}
                      disabled={busyPlan !== null}
                      className="w-full rounded-xl"
                    >
                      {busyPlan === card.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : null}
                      {t("premium.choose")}
                    </Button>
                  )}

                  {status?.active && status.subscription?.plan === card.id && status.subscription.expiresAt ? (
                    <p className="text-center text-xs text-muted-foreground">
                      {t("premium.expires", {
                        date: new Date(status.subscription.expiresAt).toLocaleDateString(locale),
                      })}
                    </p>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="flex flex-col items-center gap-3 rounded-2xl border border-border/70 bg-card/70 px-5 py-4 text-center text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2 font-medium text-foreground">
          <ShieldCheck className="size-4 text-emerald-600" /> {t("premium.securePayment")}
        </span>
        {status?.demoMode ? <p>{t("premium.demoNotice")}</p> : null}
      </section>
    </PageTransition>
  );
}
