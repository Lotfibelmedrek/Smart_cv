import { NextRequest, NextResponse } from "next/server";

import { generateQuestions } from "@/lib/interview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type QuestionsBody = {
  targetRole?: unknown;
  company?: unknown;
  skills?: unknown;
};

function toStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0)
    .slice(0, 20);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as QuestionsBody;
    const targetRole =
      typeof body.targetRole === "string" ? body.targetRole.trim() : "";

    if (!targetRole) {
      return NextResponse.json(
        { error: "Indiquez le poste visé pour générer l'entretien." },
        { status: 400 }
      );
    }

    const questions = generateQuestions({
      targetRole,
      company: typeof body.company === "string" ? body.company.trim() : null,
      skills: toStringArray(body.skills),
    });

    return NextResponse.json({ questions, targetRole });
  } catch (error) {
    console.error("[interview/questions] POST failed:", error);
    return NextResponse.json(
      { error: "Impossible de générer les questions d'entretien." },
      { status: 500 }
    );
  }
}
