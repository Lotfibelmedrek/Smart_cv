import { NextResponse } from "next/server";

import { getMarketStats } from "@/lib/jobs-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stats = await getMarketStats();
    return NextResponse.json(stats);
  } catch (error) {
    console.error("[jobs/stats] GET failed:", error);
    return NextResponse.json(
      { error: "Impossible de calculer les statistiques du marché." },
      { status: 500 }
    );
  }
}
