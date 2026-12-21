import { NextRequest, NextResponse } from "next/server";

import { getAuthenticatedUserFromRequest } from "@/lib/auth";
import { isChargilyEnabled } from "@/lib/chargily";
import { getSubscription, isSubscriptionActive } from "@/lib/premium";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUserFromRequest(request);
  const demoMode = !isChargilyEnabled();

  if (!user) {
    return NextResponse.json({
      authenticated: false,
      plan: "free",
      active: false,
      demoMode,
    });
  }

  const subscription = await getSubscription(user.id);

  return NextResponse.json({
    authenticated: true,
    subscription,
    active: isSubscriptionActive(subscription),
    demoMode,
  });
}
