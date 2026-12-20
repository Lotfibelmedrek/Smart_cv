import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Observatoire du marché tech algérien",
  description:
    "Compétences les plus demandées, salaires par niveau et par wilaya, entreprises qui recrutent en Algérie : statistiques calculées en temps réel.",
};

export default function MarketTrendsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
