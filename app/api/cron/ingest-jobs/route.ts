import { timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { JobSourceError } from "@/lib/job-sources/types";
import {
  ingestAllJobs,
  ingestCareerjetJobs,
  ingestEmploiticJobs,
} from "@/lib/jobs-ingest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

function getProvidedSecret(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  if (authorization.toLowerCase().startsWith("bearer ")) {
    return authorization.slice(7).trim();
  }

  return (
    request.headers.get("x-cron-secret") ??
    request.headers.get("x-ingest-secret") ??
    new URL(request.url).searchParams.get("secret") ??
    ""
  );
}

function isAuthorized(request: NextRequest) {
  const expected = (process.env.CRON_SECRET ?? "").trim();
  if (!expected) {
    return { ok: false as const, reason: "missing_secret" as const };
  }

  const provided = getProvidedSecret(request);
  if (!provided || !safeEqual(provided, expected)) {
    return { ok: false as const, reason: "unauthorized" as const };
  }

  return { ok: true as const };
}

function parseBoolean(value: unknown) {
  return value === true || value === "1" || value === "true" || value === "yes";
}

async function readOptions(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  let body: Record<string, unknown> = {};

  if (request.method === "POST") {
    try {
      const parsed = (await request.json()) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    } catch {
      // Corps vide ou non JSON : on garde les paramètres d'URL.
    }
  }

  const keywords =
    (typeof body.keywords === "string" ? body.keywords : undefined) ??
    searchParams.get("keywords") ??
    undefined;
  const location =
    (typeof body.location === "string" ? body.location : undefined) ??
    searchParams.get("location") ??
    undefined;
  const rawPages = body.pages ?? searchParams.get("pages");
  const rawPageSize =
    body.pageSize ?? body.page_size ?? searchParams.get("pageSize") ?? searchParams.get("page_size");
  const toOptionalNumber = (value: unknown) => {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim()) {
      const parsed = Number.parseInt(value, 10);
      return Number.isFinite(parsed) ? parsed : undefined;
    }
    return undefined;
  };
  const pages = toOptionalNumber(rawPages);
  const pageSize = toOptionalNumber(rawPageSize);
  const dryRun = parseBoolean(body.dryRun ?? body.dry_run) || parseBoolean(searchParams.get("dryRun") ?? searchParams.get("dry_run"));

  const rawSource = (
    (typeof body.source === "string" ? body.source : undefined) ??
    searchParams.get("source") ??
    searchParams.get("src") ??
    ""
  )
    .trim()
    .toLowerCase();
  // Par défaut : toutes les sources (Emploitic gratuit + Careerjet si configuré).
  // Si des mots-clés ou une localisation sont fournis sans source explicite,
  // on cible Careerjet (seule source qui gère ces filtres).
  const source = rawSource || (keywords || location ? "careerjet" : "all");

  return { keywords, location, pages, pageSize, dryRun, source };
}

async function handle(request: NextRequest) {
  const auth = isAuthorized(request);
  if (!auth.ok) {
    if (auth.reason === "missing_secret") {
      return NextResponse.json(
        {
          error:
            "CRON_SECRET n'est pas configuré. Ajoutez CRON_SECRET dans les variables d'environnement Vercel.",
          code: "missing_cron_secret",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { error: "Non autorisé. Fournissez Authorization: Bearer <CRON_SECRET>.", code: "unauthorized" },
      { status: 401 }
    );
  }

  try {
    const options = await readOptions(request);

    if (options.source === "emploitic") {
      const summary = await ingestEmploiticJobs({ pages: options.pages, dryRun: options.dryRun });
      return NextResponse.json({ ok: true, ...summary });
    }

    if (options.source === "careerjet") {
      const summary = await ingestCareerjetJobs(options);
      return NextResponse.json({ ok: true, ...summary });
    }

    if (options.source === "all") {
      const summary = await ingestAllJobs(options);
      return NextResponse.json(summary, { status: summary.ok ? 200 : 502 });
    }

    return NextResponse.json(
      {
        ok: false,
        error: "Source inconnue. Utilisez source=all, source=emploitic ou source=careerjet.",
        code: "invalid_source",
      },
      { status: 400 }
    );
  } catch (error) {
    if (error instanceof JobSourceError) {
      return NextResponse.json(
        { ok: false, error: error.message, code: error.code },
        { status: error.status }
      );
    }

    console.error("[cron/ingest-jobs] failed:", error);
    return NextResponse.json(
      { ok: false, error: "Échec de l'import des offres.", code: "internal_error" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function POST(request: NextRequest) {
  return handle(request);
}
