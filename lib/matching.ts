import type { CVResult } from "@/lib/types";

export interface MatchableJob {
  id: number;
  title: string;
  company: string;
  wilaya: string;
  level: string;
  skills: string[];
  description: string;
}

export interface SkillOverlap {
  matched: string[];
  missing: string[];
  coverage: number;
}

export function clamp01(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

function normalizeSkill(skill: string) {
  return skill.trim().toLowerCase();
}

export function computeSkillOverlap(
  candidateSkills: string[],
  jobSkills: string[]
): SkillOverlap {
  const candidateSet = new Set(candidateSkills.map(normalizeSkill));
  const matched: string[] = [];
  const missing: string[] = [];

  for (const skill of jobSkills) {
    if (candidateSet.has(normalizeSkill(skill))) {
      matched.push(skill);
    } else {
      missing.push(skill);
    }
  }

  const coverage = jobSkills.length > 0 ? matched.length / jobSkills.length : 0;

  return { matched, missing, coverage };
}

export function buildCvText(result: CVResult, targetRole?: string | null) {
  const candidate = result.candidate;

  return [
    targetRole ?? "",
    candidate.level,
    `${candidate.experience_years} ans d'expérience`,
    candidate.education,
    candidate.summary,
    `Compétences: ${candidate.skills.join(", ")}`,
    result.matches
      .slice(0, 3)
      .map((match) => match.title)
      .join(", "),
  ]
    .filter((part) => part && part.trim().length > 0)
    .join(" | ");
}

export function computeMatchScore(similarity: number, coverage: number) {
  const semantic = clamp01(similarity);
  const skills = clamp01(coverage);

  return Math.round(100 * (0.55 * semantic + 0.45 * skills));
}

export function explainMatch(input: {
  similarity: number;
  matched: string[];
  missing: string[];
  jobSkills: string[];
}) {
  const semanticPercent = Math.round(clamp01(input.similarity) * 100);
  const coveragePercent =
    input.jobSkills.length > 0
      ? Math.round((input.matched.length / input.jobSkills.length) * 100)
      : 0;

  const parts = [
    `${coveragePercent} % des compétences requises couvertes`,
    `similarité sémantique ${semanticPercent} %`,
  ];

  if (input.missing.length > 0) {
    parts.push(`à renforcer : ${input.missing.slice(0, 3).join(", ")}`);
  } else if (input.jobSkills.length > 0) {
    parts.push("toutes les compétences clés sont présentes");
  }

  return parts.join(" · ");
}

export function formatSalary(min: number, max: number, currency = "DZD") {
  const formatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  return `${formatter.format(min)} – ${formatter.format(max)} ${currency}`;
}
