import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bot Telegram & WhatsApp — offres et matching",
  description:
    "Recevez les dernières offres d'emploi en Algérie, lancez un matching avec vos compétences et suivez le marché directement depuis Telegram ou WhatsApp, en français, anglais ou arabe.",
  alternates: { canonical: "/bot" },
};

export default function BotLayout({ children }: { children: React.ReactNode }) {
  return children;
}
