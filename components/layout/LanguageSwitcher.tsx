"use client";

import { Globe2 } from "lucide-react";

import { useI18n } from "@/components/i18n-provider";
import { LOCALES, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      className={cn(
        "relative inline-flex items-center gap-1 rounded-xl border border-border/70 bg-card/80 px-1 py-1",
        className
      )}
    >
      <Globe2 className="ml-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <label className="sr-only" htmlFor="smartcv-language">
        {t("nav.language")}
      </label>
      <select
        id="smartcv-language"
        value={locale}
        onChange={(event) => setLocale(event.target.value as Locale)}
        aria-label={t("nav.language")}
        className="cursor-pointer appearance-none rounded-lg bg-transparent py-1 pl-1 pr-5 text-xs font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        {LOCALES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.short}
          </option>
        ))}
      </select>
    </div>
  );
}
