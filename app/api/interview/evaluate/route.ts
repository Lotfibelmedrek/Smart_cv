import { NextRequest, NextResponse } from "next/server";

import { evaluateAnswer, type InterviewQuestion, type InterviewQuestionKind } from "@/lib/interview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type EvaluateBody = {
  question?: unknown;
  answer?: unknown;
};

function parseQuestion(value: unknown): InterviewQuestion | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const text = typeof record.text === "string" ? record.text.trim() : "";

  if (!text) {
    return null;
  }

  const kind: InterviewQuestionKind =
    record.kind === "technical" || record.kind === "behavioral" ? record.kind : "intro";

  return {
    id: Number.isFinite(Number(record.id)) ? Number(record.id) : 1,
    kind,
    text,
    expectedKeywords: Array.isArray(record.expectedKeywords)
      ? record.expectedKeywords
          .map((item) => (typeof item === "string" ? item.trim() : ""))
          .filter((item) => item.length > 0)
      : [],
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as EvaluateBody;
    const question = parseQuestion(body.question);

    if (!question) {
      return NextResponse.json({ error: "Question invalide." }, { status: 400 });
    }

    const answer = typeof body.answer === "string" ? body.answer : "";
    const evaluation = evaluateAnswer(question, answer);

    return NextResponse.json({ evaluation });
  } catch (error) {
    console.error("[interview/evaluate] POST failed:", error);
    return NextResponse.json(
      { error: "Impossible d'évaluer la réponse." },
      { status: 500 }
    );
  }
}
