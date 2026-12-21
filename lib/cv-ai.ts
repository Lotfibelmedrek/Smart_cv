import "server-only";

import { chatJson, isLlmEnabled } from "@/lib/llm";
import type { Candidate } from "@/lib/types";

export interface CvAiInput {
  text: string;
  fullName: string;
  dreamCompany: string;
  targetRole: string;
}

export interface CvAiFallback {
  fullName: string;
  dreamCompany: string;
  targetRole: string;
}

const SYSTEM_PROMPT = `Tu es un expert RH et ATS en Algérie. Tu analyses le texte d'un CV (en français, anglais ou arabe) pour un candidat qui vise un poste précis.

Réponds UNIQUEMENT par un objet JSON valide, sans texte autour, avec exactement ces clés :
{
  "name": "nom complet du candidat tel qu'il apparaît dans le CV",
  "level": "Junior" | "Mid" | "Senior",
  "skills": ["compétences techniques et transversales réellement présentes dans le CV"],
  "score": nombre entier de 0 à 100,
  "education": "diplôme / formation la plus élevée",
  "experience_years": nombre (années d'expérience professionnelle, 0 si aucune),
  "summary": "résumé du profil en 2 à 3 phrases, en français, factuel",
  "email": "email ou null",
  "phone": "téléphone ou null",
  "linkedin": "URL LinkedIn ou null",
  "github": "URL GitHub ou null"
}

Règles :
- N'invente rien : si une information n'est pas dans le CV, mets null (ou 0 pour experience_years, [] pour skills).
- "skills" : 5 à 15 compétences concrètes et pertinentes pour le poste visé, sans doublons.
- "level" : Junior (0-2 ans ou débutant/stage), Mid (2-5 ans ou confirmé), Senior (5+ ans ou expert/manager).
- "score" : score d'employabilité global (0-100) évaluant clarté du CV, complétude des coordonnées, formation, expérience, compétences et adéquation avec le poste visé. Sois réaliste et exigeant.
- "summary" : mentionne le poste visé et les points forts du CV.`;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function asText(value: unknown, maxLength = 600): string {
  if (typeof value !== "string") {
    return "";
  }
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function asOptionalText(value: unknown, maxLength = 200): string | null {
  const text = asText(value, maxLength);
  return text.length > 0 ? text : null;
}

function asSkills(value: unknown): string[] {
  const list = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  const seen = new Set<string>();
  const skills: string[] = [];

  for (const entry of list) {
    if (typeof entry !== "string") {
      continue;
    }
    const skill = entry.replace(/\s+/g, " ").trim().slice(0, 60);
    const key = skill.toLowerCase();
    if (!skill || seen.has(key)) {
      continue;
    }
    seen.add(key);
    skills.push(skill);
    if (skills.length >= 15) {
      break;
    }
  }

  return skills;
}

function normalizeLevel(value: unknown): Candidate["level"] {
  const normalized = asText(value, 30).toLowerCase();
  if (normalized === "senior" || normalized.includes("senior")) {
    return "Senior";
  }
  if (
    normalized === "mid" ||
    normalized === "middle" ||
    normalized.includes("confirm") ||
    normalized.includes("experiment") ||
    normalized.includes("intermediaire")
  ) {
    return "Mid";
  }
  return "Junior";
}

function clampNumber(value: unknown, min: number, max: number, fallback: number) {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

/** Normalise la réponse (parfois approximative) d'un LLM en `Candidate` fiable. */
export function normalizeCvAiCandidate(raw: unknown, fallback: CvAiFallback): Candidate | null {
  const record = asRecord(raw);
  if (!record) {
    return null;
  }

  const source = asRecord(record.candidate) ?? record;
  const skills = asSkills(source.skills);
  const summaryText = asText(source.summary, 600);
  const education = asText(source.education, 160);

  if (skills.length === 0 && !summaryText && !education) {
    return null;
  }

  const name = asText(source.name, 120) || fallback.fullName;
  const score = Math.round(clampNumber(source.score, 0, 100, 60));
  const experience = Math.round(clampNumber(source.experience_years ?? source.experienceYears, 0, 50, 0));

  return {
    name,
    level: normalizeLevel(source.level),
    skills,
    score,
    education: education || "Diplôme / formation à préciser",
    experience_years: experience,
    summary:
      summaryText ||
      `Profil ${fallback.targetRole} orienté ${fallback.dreamCompany}, avec des compétences en ${
        skills.slice(0, 3).join(", ") || "formation"
      }.`,
    email: asOptionalText(source.email, 160),
    phone: asOptionalText(source.phone, 60),
    linkedin: asOptionalText(source.linkedin, 300),
    github: asOptionalText(source.github, 300),
  };
}

function buildUserPrompt(input: CvAiInput) {
  return [
    `Poste visé : ${input.targetRole}`,
    `Entreprise visée : ${input.dreamCompany}`,
    `Nom fourni par le candidat : ${input.fullName}`,
    "",
    "--- DÉBUT DU TEXTE DU CV ---",
    input.text,
    "--- FIN DU TEXTE DU CV ---",
    "",
    "Analyse ce CV et renvoie l'objet JSON demandé.",
  ].join("\n");
}

/**
 * Analyse réelle d'un CV via un LLM compatible OpenAI.
 * Renvoie `null` si aucune clé n'est configurée ou si l'appel échoue.
 */
export async function analyzeCvWithAi(
  input: CvAiInput,
  options: { fetchImpl?: typeof fetch } = {}
): Promise<Candidate | null> {
  if (!isLlmEnabled()) {
    return null;
  }

  const raw = await chatJson<unknown>(SYSTEM_PROMPT, buildUserPrompt(input), {
    timeoutMs: 45_000,
    fetchImpl: options.fetchImpl,
  });

  if (!raw) {
    return null;
  }

  return normalizeCvAiCandidate(raw, input);
}
