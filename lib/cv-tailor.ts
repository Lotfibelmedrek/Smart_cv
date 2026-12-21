import type { Candidate } from "@/lib/types";

export interface TailoredCv {
  headline: string;
  summary: string;
  bullets: string[];
  keywords: string[];
  coverLetter: string;
  atsScoreBefore: number;
  atsScoreAfter: number;
  tips: string[];
}

function unique(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

export function buildTailoredCv(input: {
  candidate: Candidate;
  targetRole: string;
  company: string;
  jobSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  skillCoverage: number;
}): TailoredCv {
  const { candidate, targetRole, company, jobSkills, matchedSkills, missingSkills } = input;
  const years = candidate.experience_years;
  const seniority = `${candidate.level}${years > 0 ? ` avec ${years} an${years > 1 ? "s" : ""} d'expérience` : ""}`;
  const topSkills = unique([...matchedSkills, ...candidate.skills]).slice(0, 5);
  const keySkills = topSkills.length > 0 ? topSkills : jobSkills.slice(0, 4);

  const headline = `${candidate.name} — ${targetRole}${company ? ` chez ${company}` : ""}`;

  const summary = [
    `${candidate.name}, ${seniority}${candidate.education ? ` (${candidate.education})` : ""}.`,
    `Profil orienté ${keySkills.join(", ")}, avec une motivation forte pour le poste de ${targetRole}${
      company ? ` chez ${company}` : ""
    }.`,
    candidate.summary ? candidate.summary : "Objectif : apporter une contribution concrète et monter rapidement en compétences.",
  ].join(" ");

  const bullets: string[] = [];

  if (keySkills.length > 0) {
    bullets.push(
      `Conception et mise en œuvre de solutions avec ${keySkills.slice(0, 3).join(", ")}.`
    );
  }

  bullets.push(
    "Collaboration avec des équipes pluridisciplinaires pour livrer des projets dans les délais."
  );

  if (matchedSkills.length > 0) {
    bullets.push(
      `Expérience alignée avec les exigences du poste : ${matchedSkills.slice(0, 4).join(", ")}.`
    );
  }

  bullets.push(
    "Résolution de problèmes concrets, amélioration continue et souci de la qualité."
  );

  if (candidate.education) {
    bullets.push(`Formation : ${candidate.education}.`);
  }

  const keywords = unique([...jobSkills, ...missingSkills]).slice(0, 18);

  const coverLetter = [
    "Madame, Monsieur,",
    `Je vous adresse ma candidature pour le poste de ${targetRole}${
      company ? ` au sein de ${company}` : ""
    }. ${seniority.charAt(0).toUpperCase() + seniority.slice(1)}, je souhaite mettre mes compétences au service de vos projets.`,
    `Mon parcours m'a permis de développer une expertise en ${keySkills
      .slice(0, 3)
      .join(", ") || "les compétences clés du poste"}. ${
      candidate.summary || "Je suis reconnu(e) pour ma rigueur, mon autonomie et ma capacité d'apprentissage rapide."
    }`,
    `Je serais ravi(e) d'échanger avec vous pour détailler ma motivation et ma contribution possible. Je vous remercie de l'attention portée à ma candidature.`,
    `Cordialement,\n${candidate.name}${candidate.email ? `\n${candidate.email}` : ""}${
      candidate.phone ? `\n${candidate.phone}` : ""
    }`,
  ].join("\n\n");

  const atsScoreBefore = Math.round(Math.max(0, Math.min(100, input.skillCoverage * 100)));
  const atsScoreAfter = Math.min(97, atsScoreBefore + missingSkills.length * 5 + 10);

  const tips: string[] = [
    "Adaptez l'ordre de vos compétences pour placer en premier celles demandées par l'offre.",
    "Ajoutez des résultats mesurables (pourcentages, volumes, délais) à chaque expérience.",
    "Gardez un CV d'une page, lisible par les ATS : pas de tableaux ni d'images de texte.",
    "Personnalisez la lettre de motivation avec le nom de l'entreprise et du poste.",
  ];

  if (missingSkills.length > 0) {
    tips.push(`Compétences à renforcer pour ce poste : ${missingSkills.slice(0, 5).join(", ")}.`);
  }

  return {
    headline,
    summary,
    bullets,
    keywords,
    coverLetter,
    atsScoreBefore,
    atsScoreAfter,
    tips,
  };
}
