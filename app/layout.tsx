import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { Providers } from "@/components/providers";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://smart-cv-tau-olive.vercel.app"
  ),
  title: {
    default: "Smart CV Matcher Algeria",
    template: "%s · Smart CV Matcher DZ",
  },
  description:
    "Analyse IA de CV, matching sémantique avec les offres d'emploi en Algérie tous secteurs (santé, finance, BTP, éducation, informatique, commerce…), CV sur-mesure, lettre de motivation et simulateur d'entretien pour étudiants et jeunes diplômés.",
  keywords: [
    "CV",
    "emploi Algérie",
    "offres d'emploi Algérie",
    "ATS",
    "matching CV",
    "entretien",
    "lettre de motivation",
    "DZD",
  ],
  applicationName: "Smart CV Matcher DZ",
  authors: [{ name: "Smart CV Matcher DZ" }],
  openGraph: {
    type: "website",
    locale: "fr_DZ",
    siteName: "Smart CV Matcher DZ",
    title: "Smart CV Matcher DZ — CV, offres d'emploi tous secteurs et entretiens en Algérie",
    description:
      "Analysez votre CV, trouvez les offres qui vous correspondent vraiment, générez un CV sur-mesure et préparez vos entretiens.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Smart CV Matcher DZ",
    description:
      "Analyse IA de CV, matching sémantique avec les offres d'emploi algériennes tous secteurs, CV sur-mesure et simulateur d'entretien.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" dir="ltr" suppressHydrationWarning>
      <body className={`${inter.variable} bg-background font-sans text-foreground antialiased`}>
        <Providers>
          <div className="relative min-h-screen overflow-hidden">
            <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_left,#dbeafe_0%,transparent_40%),radial-gradient(circle_at_bottom_right,#bae6fd_0%,transparent_45%)] dark:bg-[radial-gradient(circle_at_top_left,#1e3a8a_0%,transparent_42%),radial-gradient(circle_at_bottom_right,#0f172a_0%,transparent_45%)]" />
            <Navbar />
            <div className="mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-8">
              {children}
            </div>
            <Footer />
          </div>
        </Providers>
      </body>
    </html>
  );
}
