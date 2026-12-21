"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";

import { useI18n } from "@/components/i18n-provider";
import type { TranslationKey } from "@/lib/i18n";

const links: Array<{ key: TranslationKey; href: string }> = [
  { key: "footer.privacy", href: "#" },
  { key: "footer.terms", href: "#" },
  { key: "footer.contact", href: "#" },
];

export function Footer() {
  const year = new Date().getFullYear();
  const { t } = useI18n();

  return (
    <footer className="border-t border-border/70 bg-card/70 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-primary/15 p-1.5 text-primary">
            <Sparkles className="size-4" />
          </span>
          <p className="text-sm text-muted-foreground">
            © {year} Smart CV Matcher Algeria. {t("footer.rights")}
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          {links.map((link) => (
            <Link key={link.key} href={link.href} className="transition-colors hover:text-foreground">
              {t(link.key)}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
