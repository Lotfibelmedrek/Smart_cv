import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Offres d'emploi tech en Algérie",
  description:
    "Offres d'emploi tech en Algérie (Alger, Oran, Constantine…) avec salaires en DZD et score de matching sémantique avec votre CV.",
};

export default function JobsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
