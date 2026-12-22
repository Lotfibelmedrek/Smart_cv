import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Offres d'emploi en Algérie — tous secteurs",
  description:
    "Offres d'emploi en Algérie tous secteurs (santé, finance, BTP, éducation, informatique, commerce…) à Alger, Oran, Constantine… avec salaires en DZD et score de matching sémantique avec votre CV.",
  alternates: { canonical: "/jobs" },
};

export default function JobsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
