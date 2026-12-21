import { NextRequest, NextResponse } from "next/server";

import { getAuthenticatedUserFromRequest } from "@/lib/auth";
import { buildTailoredCv, type TailoredCv } from "@/lib/cv-tailor";
import { getHistoryForUser } from "@/lib/history-store";
import { getJobById } from "@/lib/jobs-store";
import { generateJson, isLlmEnabled } from "@/lib/llm";
import { computeSkillOverlap } from "@/lib/matching";
import type { Candidate } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

type TailorBody = {
  jobId?: unknown;
  candidate?: unknown;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function cleanString(value: unknown, fallback = "") {
  if (typeof value !== "string") {
    return fallback;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function cleanSkills(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0)
    .slice(0, 60);
}

function normalizeLevel(value: unknown): Candidate["level"] {
  const level = cleanString(value, "Junior").toLowerCase();

  if (level.startsWith("senior")) {
    return "Senior";
  }

  if (level.startsWith("mid")) {
    return "Mid";
  }

  return "Junior";
}

function parseCandidate(value: unknown): Candidate | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  const name = cleanString(record.name);
  if (!name) {
    return null;
  }

  const years = Number(record.experience_years);

  return {
    name,
    level: normalizeLevel(record.level),
    skills: cleanSkills(record.skills),
    score: Number.isFinite(Number(record.score)) ? Number(record.score) : 0,
    education: cleanString(record.education, "Non renseigné"),
    experience_years: Number.isFinite(years) ? Math.max(0, Math.round(years)) : 0,
    summary: cleanString(record.summary),
    email: cleanString(record.email) || null,
    phone: cleanString(record.phone) || null,
    linkedin: cleanString(record.linkedin) || null,
    github: cleanString(record.github) || null,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as TailorBody;
    const jobId = Number(body.jobId);

    if (!Number.isFinite(jobId) || jobId <= 0) {
      return NextResponse.json({ error: "Offre invalide." }, { status: 400 });
    }

    const job = await getJobById(Math.trunc(jobId));

    if (!job) {
      return NextResponse.json({ error: "Offre introuvable." }, { status: 404 });
    }

    let candidate = parseCandidate(body.candidate);

    if (!candidate) {
      const user = await getAuthenticatedUserFromRequest(request);

      if (user) {
        const history = await getHistoryForUser(user.id);
        candidate = history[0]?.result.candidate ?? null;
      }
    }

    if (!candidate) {
      return NextResponse.json(
        {
          error:
            "Aucun CV trouvé. Analysez d'abord votre CV pour générer une version personnalisée.",
        },
        { status: 400 }
      );
    }

    const overlap = computeSkillOverlap(candidate.skills, job.skills);
    const coverage = job.skills.length > 0 ? overlap.matched.length / job.skills.length : 0;

    const tailored = buildTailoredCv({
      candidate,
      targetRole: job.title,
      company: job.company,
      jobSkills: job.skills,
      matchedSkills: overlap.matched,
      missingSkills: overlap.missing,
      skillCoverage: coverage,
    });

    let result: TailoredCv = tailored;
    let llmUsed = false;

    if (isLlmEnabled()) {
      const enhanced = await generateJson<{
        summary?: string;
        bullets?: string[];
        coverLetter?: string;
      }>(
        [
          "Tu es un expert en recrutement en Algérie, tous secteurs d'activité confondus (santé, finance, BTP, éducation, informatique, industrie, commerce…).",
          "Réécris le CV du candidat pour maximiser ses chances sur l'offre ciblée, en français.",
          "Réponds uniquement en JSON avec les clés: summary (string, 3 phrases max),",
          "bullets (tableau de 4 à 6 puces avec résultats mesurables), coverLetter (string, lettre courte).",
        ].join(" "),
        JSON.stringify({
          candidate,
          job,
          matchedSkills: overlap.matched,
          missingSkills: overlap.missing,
        }),
        {}
      );

      const patch: Partial<TailoredCv> = {};

      if (typeof enhanced.summary === "string" && enhanced.summary.trim().length > 40) {
        patch.summary = enhanced.summary.trim();
      }

      if (Array.isArray(enhanced.bullets)) {
        const bullets = enhanced.bullets
          .map((item) => (typeof item === "string" ? item.trim() : ""))
          .filter((item) => item.length > 10)
          .slice(0, 6);

        if (bullets.length >= 3) {
          patch.bullets = bullets;
        }
      }

      if (typeof enhanced.coverLetter === "string" && enhanced.coverLetter.trim().length > 120) {
        patch.coverLetter = enhanced.coverLetter.trim();
      }

      if (Object.keys(patch).length > 0) {
        result = { ...tailored, ...patch };
        llmUsed = true;
      }
    }

    return NextResponse.json({ job, tailored: result, llm_used: llmUsed });
  } catch (error) {
    console.error("[cv/tailor] POST failed:", error);
    return NextResponse.json(
      { error: "La génération du CV personnalisé a échoué." },
      { status: 500 }
    );
  }
}
