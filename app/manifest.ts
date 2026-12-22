import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Smart CV Matcher DZ",
    short_name: "Smart CV",
    description:
      "Analyse IA de CV, matching avec les offres d'emploi en Algérie, CV sur-mesure et simulateur d'entretien.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b1220",
    theme_color: "#0b1220",
    lang: "fr",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
