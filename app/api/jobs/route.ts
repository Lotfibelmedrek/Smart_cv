import { NextRequest, NextResponse } from "next/server";

import { getJobFilterOptions, searchJobs } from "@/lib/jobs-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const jobs = await searchJobs({
      q: searchParams.get("q") ?? undefined,
      wilaya: searchParams.get("wilaya") ?? undefined,
      level: searchParams.get("level") ?? undefined,
      contract: searchParams.get("contract") ?? undefined,
      skill: searchParams.get("skill") ?? undefined,
      category: searchParams.get("category") ?? searchParams.get("domain") ?? undefined,
      limit: Number(searchParams.get("limit") ?? 60),
    });

    const filters = await getJobFilterOptions();

    return NextResponse.json({ jobs, total: jobs.length, filters });
  } catch (error) {
    console.error("[jobs] GET failed:", error);
    return NextResponse.json(
      { error: "Impossible de charger les offres pour le moment." },
      { status: 500 }
    );
  }
}
