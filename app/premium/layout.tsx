import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Premium — CV sur-mesure et matching illimité",
  description:
    "Passez à Smart CV Premium : analyses et CV sur-mesure illimités, lettres de motivation, simulateur d'entretien avancé et accès prioritaire aux nouvelles fonctionnalités. Paiement CIB / Edahabia via Chargily.",
  alternates: { canonical: "/premium" },
};

export default function PremiumLayout({ children }: { children: React.ReactNode }) {
  return children;
}
