import { NextRequest, NextResponse } from "next/server";

import { matchJobsForCandidate } from "@/lib/jobs-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type MatchRequestBody = {
  skills?: unknown;
  level?: unknown;
  targetRole?: unknown;
  summary?: unknown;
  experienceYears?: unknown;
  limit?: unknown;
};

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0)
    .slice(0, 60);
}

function toOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as MatchRequestBody;
    const skills = toStringArray(body.skills);

    if (skills.length === 0) {
      return NextResponse.json(
        { error: "Ajoutez au moins une compétence pour lancer le matching." },
        { status: 400 }
      );
    }

    const experienceYears = Number(body.experienceYears);
    const limit = Number(body.limit);

    const matches = await matchJobsForCandidate(
      {
        skills,
        level: toOptionalString(body.level),
        targetRole: toOptionalString(body.targetRole),
        summary: toOptionalString(body.summary),
        experienceYears: Number.isFinite(experienceYears) ? experienceYears : undefined,
      },
      Number.isFinite(limit) ? Math.min(Math.max(1, Math.trunc(limit)), 20) : 8
    );

    return NextResponse.json({ matches, total: matches.length });
  } catch (error) {
    console.error("[jobs/match] POST failed:", error);
    return NextResponse.json(
      { error: "Le matching a échoué. Réessayez dans un instant." },
      { status: 500 }
    );
  }
}
