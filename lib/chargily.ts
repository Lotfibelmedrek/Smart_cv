import "server-only";

import { createHmac, timingSafeEqual } from "crypto";

const LIVE_API_BASE = "https://pay.chargily.net/api/v2";
const TEST_API_BASE = "https://pay.chargily.net/test/api/v2";

export function isChargilyEnabled() {
  return Boolean(process.env.CHARGILY_SECRET_KEY?.trim());
}

function getApiBase() {
  const configured = process.env.CHARGILY_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  const secret = process.env.CHARGILY_SECRET_KEY?.trim() ?? "";
  return secret.startsWith("test_") ? TEST_API_BASE : LIVE_API_BASE;
}

export async function createChargilyCheckout(input: {
  amount: number;
  description: string;
  successUrl: string;
  failureUrl: string;
  webhookUrl: string;
  locale: "fr" | "en" | "ar";
  metadata: Record<string, string>;
}): Promise<{ id: string; checkout_url: string }> {
  const secret = process.env.CHARGILY_SECRET_KEY?.trim();
  if (!secret) {
    throw new Error("CHARGILY_SECRET_KEY is not configured.");
  }

  const response = await fetch(`${getApiBase()}/checkouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amount,
      currency: "dzd",
      success_url: input.successUrl,
      failure_url: input.failureUrl,
      webhook_endpoint: input.webhookUrl,
      description: input.description,
      locale: input.locale,
      metadata: input.metadata,
    }),
  });

  const payload = (await response.json().catch(() => null)) as
    | { id?: string; checkout_url?: string; message?: string }
    | null;

  if (!response.ok || !payload?.checkout_url) {
    throw new Error(payload?.message ?? `Chargily error (${response.status}).`);
  }

  return {
    id: payload.id ?? "",
    checkout_url: payload.checkout_url,
  };
}

export function verifyChargilySignature(rawBody: string, signature: string | null) {
  const secret = process.env.CHARGILY_SECRET_KEY?.trim();
  if (!secret || !signature) {
    return false;
  }

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf-8");
  const receivedBuffer = Buffer.from(signature.trim(), "utf-8");

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, receivedBuffer);
}
