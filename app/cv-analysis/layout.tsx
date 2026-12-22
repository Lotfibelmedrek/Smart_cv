import type { Metadata } from "next";

import { CVAnalysisSidebar } from "@/components/layout/CVAnalysisSidebar";

export const metadata: Metadata = {
  title: "Analyse de CV par IA",
  description:
    "Importez votre CV PDF et obtenez une analyse IA complète : profil extrait, score d'employabilité, compétences, conseils d'expert et matching avec les offres d'emploi en Algérie.",
  alternates: { canonical: "/cv-analysis" },
};

export default function CVAnalysisLayout({ children }: { children: React.ReactNode }) {
  return (
    <section className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <CVAnalysisSidebar />
      <div>{children}</div>
    </section>
  );
}
