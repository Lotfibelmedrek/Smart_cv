import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { Providers } from "@/components/providers";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://smart-cv-tau-olive.vercel.app"
).replace(/\/+$/, "");

const SITE_DESCRIPTION =
  "Analyse IA de CV, matching sémantique avec les offres d'emploi en Algérie tous secteurs (santé, finance, BTP, éducation, informatique, commerce…), CV sur-mesure, lettre de motivation et simulateur d'entretien pour étudiants et jeunes diplômés.";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1220" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Smart CV Matcher DZ — Analyse de CV IA & offres d'emploi en Algérie",
    template: "%s · Smart CV Matcher DZ",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "analyse CV IA",
    "CV Algérie",
    "emploi Algérie",
    "offres d'emploi Algérie",
    "emploi informatique Algérie",
    "matching CV offres",
    "ATS",
    "CV sur-mesure",
    "lettre de motivation",
    "simulateur entretien",
    "salaires DZD",
    "jeunes diplômés",
    "Smart CV Matcher DZ",
  ],
  applicationName: "Smart CV Matcher DZ",
  authors: [{ name: "Lotfi Belmedrek" }],
  creator: "Lotfi Belmedrek",
  publisher: "Smart CV Matcher DZ",
  category: "business",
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
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: "Smart CV Matcher DZ",
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: ["fr", "en", "ar"],
      offers: { "@type": "Offer", price: "0", priceCurrency: "DZD" },
      featureList: [
        "Analyse de CV par IA et score d'employabilité",
        "Matching sémantique avec des offres d'emploi réelles en Algérie",
        "CV sur-mesure optimisé ATS et lettre de motivation",
        "Simulateur d'entretien avec feedback",
        "Observatoire du marché de l'emploi",
        "Bots Telegram et WhatsApp",
      ],
      author: { "@type": "Person", name: "Lotfi Belmedrek" },
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Smart CV Matcher DZ",
      url: SITE_URL,
      founder: { "@type": "Person", name: "Lotfi Belmedrek" },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "Smart CV Matcher DZ",
      inLanguage: ["fr", "en", "ar"],
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" dir="ltr" suppressHydrationWarning>
      <body className={`${inter.variable} bg-background font-sans text-foreground antialiased`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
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
