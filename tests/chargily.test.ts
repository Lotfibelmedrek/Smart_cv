import { createHmac } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createChargilyCheckout, isChargilyEnabled, verifyChargilySignature } from "@/lib/chargily";

const ENV_KEYS = ["CHARGILY_SECRET_KEY", "CHARGILY_API_URL"] as const;
let savedEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = savedEnv[key];
    }
  }
});

describe("Chargily integration", () => {
  it("is disabled without a secret key and enabled with a test key", () => {
    expect(isChargilyEnabled()).toBe(false);
    process.env.CHARGILY_SECRET_KEY = "test_sk_example";
    expect(isChargilyEnabled()).toBe(true);
  });

  it("verifies the HMAC SHA-256 webhook signature", () => {
    process.env.CHARGILY_SECRET_KEY = "test_sk_example";
    const payload = JSON.stringify({ type: "checkout.paid", data: { id: "ch_1", status: "paid" } });
    const signature = createHmac("sha256", "test_sk_example").update(payload).digest("hex");

    expect(verifyChargilySignature(payload, signature)).toBe(true);
    expect(verifyChargilySignature(payload, "0".repeat(64))).toBe(false);
    expect(verifyChargilySignature(payload, null)).toBe(false);
    expect(verifyChargilySignature(`${payload} `, signature)).toBe(false);
  });

  it("creates a test-mode checkout on the test API base URL", async () => {
    process.env.CHARGILY_SECRET_KEY = "test_sk_example";
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          id: "01mad7e8wg4dn9z2yhzhprf42g",
          checkout_url: "https://pay.chargily.dz/test/checkouts/01mad7e8wg4dn9z2yhzhprf42g/pay",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const checkout = await createChargilyCheckout({
      amount: 1500,
      description: "Smart CV Pro — 1 mois",
      successUrl: "https://smart-cv.example/premium?success=1",
      failureUrl: "https://smart-cv.example/premium?canceled=1",
      webhookUrl: "https://smart-cv.example/api/premium/webhook",
      locale: "fr",
      metadata: { user_id: "user-1", plan: "pro", interval: "month" },
    });

    expect(checkout).toEqual({
      id: "01mad7e8wg4dn9z2yhzhprf42g",
      checkout_url: "https://pay.chargily.dz/test/checkouts/01mad7e8wg4dn9z2yhzhprf42g/pay",
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://pay.chargily.net/test/api/v2/checkouts");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test_sk_example");
    expect(JSON.parse(String(init.body))).toMatchObject({
      amount: 1500,
      currency: "dzd",
      webhook_endpoint: "https://smart-cv.example/api/premium/webhook",
      success_url: "https://smart-cv.example/premium?success=1",
      failure_url: "https://smart-cv.example/premium?canceled=1",
      locale: "fr",
      metadata: { user_id: "user-1", plan: "pro", interval: "month" },
    });
  });

  it("uses the live API base URL for live keys and surfaces API errors", async () => {
    process.env.CHARGILY_SECRET_KEY = "live_sk_example";
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ message: "Invalid key." }), { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createChargilyCheckout({
        amount: 1500,
        description: "Smart CV Pro",
        successUrl: "https://smart-cv.example/premium?success=1",
        failureUrl: "https://smart-cv.example/premium?canceled=1",
        webhookUrl: "https://smart-cv.example/api/premium/webhook",
        locale: "fr",
        metadata: {},
      })
    ).rejects.toThrow("Invalid key.");

    const [url] = fetchMock.mock.calls[0] as unknown as [string];
    expect(url).toBe("https://pay.chargily.net/api/v2/checkouts");
  });
});
