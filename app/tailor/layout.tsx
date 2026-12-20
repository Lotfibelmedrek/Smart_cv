import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CV sur-mesure & lettre de motivation",
  description:
    "Réécrivez votre CV pour chaque offre d'emploi (optimisation ATS, mots-clés) et générez une lettre de motivation personnalisée en PDF.",
};

export default function TailorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
