import { NextRequest, NextResponse } from "next/server";

import { verifyChargilySignature } from "@/lib/chargily";
import { activateSubscription, type BillingInterval } from "@/lib/premium";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ChargilyWebhook = {
  type?: string;
  data?: {
    metadata?: Record<string, string> | null;
  };
};

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature =
    request.headers.get("signature") ?? request.headers.get("x-signature");

  if (!verifyChargilySignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: ChargilyWebhook;
  try {
    event = JSON.parse(rawBody) as ChargilyWebhook;
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  if (event.type !== "checkout.paid") {
    return NextResponse.json({ received: true, ignored: event.type ?? "unknown" });
  }

  const metadata = event.data?.metadata ?? {};
  const userId = metadata.user_id;
  const plan = metadata.plan;
  const interval: BillingInterval = metadata.interval === "year" ? "year" : "month";

  if (!userId || (plan !== "pro" && plan !== "proPlus")) {
    return NextResponse.json({ error: "Missing metadata." }, { status: 400 });
  }

  await activateSubscription({
    userId,
    plan,
    interval,
    provider: "chargily",
  });

  return NextResponse.json({ received: true });
}
