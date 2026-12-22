import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Simulateur d'entretien IA",
  description:
    "Générez des questions d'entretien à partir de votre CV et du poste visé, répondez à l'écrit ou à la voix et recevez un feedback structuré avec un score.",
  alternates: { canonical: "/interview" },
};

export default function InterviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
