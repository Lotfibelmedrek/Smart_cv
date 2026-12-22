import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Observatoire du marché de l'emploi algérien",
  description:
    "Secteurs qui recrutent, compétences les plus demandées, salaires par niveau et par wilaya, entreprises qui recrutent en Algérie : statistiques calculées en temps réel pour tous les métiers.",
  alternates: { canonical: "/market-trends" },
};

export default function MarketTrendsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
