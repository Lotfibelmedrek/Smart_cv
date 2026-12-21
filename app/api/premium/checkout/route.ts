import { NextRequest, NextResponse } from "next/server";

import { getAuthenticatedUserFromRequest } from "@/lib/auth";
import { createChargilyCheckout, isChargilyEnabled } from "@/lib/chargily";
import { isLocale } from "@/lib/i18n";
import { getPlanAmount, type BillingInterval, type PlanId } from "@/lib/plans";
import { activateSubscription } from "@/lib/premium";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isPaidPlan(value: unknown): value is Exclude<PlanId, "free"> {
  return value === "pro" || value === "proPlus";
}

function isInterval(value: unknown): value is BillingInterval {
  return value === "month" || value === "year";
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUserFromRequest(request);

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required.", code: "auth_required" },
      { status: 401 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    plan?: unknown;
    interval?: unknown;
    locale?: unknown;
  };

  if (!isPaidPlan(body.plan)) {
    return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
  }

  const interval = isInterval(body.interval) ? body.interval : "month";
  const amount = getPlanAmount(body.plan, interval);

  if (!isChargilyEnabled()) {
    const subscription = await activateSubscription({
      userId: user.id,
      plan: body.plan,
      interval,
      provider: "demo",
      providerRef: `demo-${Date.now()}`,
    });

    return NextResponse.json({ demo: true, subscription });
  }

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? request.nextUrl.origin;

  try {
    const checkout = await createChargilyCheckout({
      amount,
      description: `Smart CV ${body.plan === "pro" ? "Pro" : "Pro+"} — ${
        interval === "year" ? "12 mois" : "1 mois"
      }`,
      successUrl: `${origin}/premium?success=1`,
      failureUrl: `${origin}/premium?canceled=1`,
      webhookUrl: `${origin}/api/premium/webhook`,
      locale: isLocale(body.locale) ? body.locale : "fr",
      metadata: {
        user_id: user.id,
        plan: body.plan,
        interval,
      },
    });

    return NextResponse.json({ demo: false, checkoutUrl: checkout.checkout_url });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to create the checkout.",
      },
      { status: 502 }
    );
  }
}
