import { NextRequest, NextResponse } from "next/server";

import { handleBotMessage } from "@/lib/bot";
import { isLocale } from "@/lib/i18n";
import { checkRateLimit, getClientIp, rateLimitHeaders } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`bot-demo:${ip}`, 30, 60_000);

  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many messages. Please wait a minute." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    message?: unknown;
    locale?: unknown;
  };

  const message = typeof body.message === "string" ? body.message.trim().slice(0, 300) : "";
  if (!message) {
    return NextResponse.json({ error: "message is required." }, { status: 400 });
  }

  const locale = isLocale(body.locale) ? body.locale : "fr";
  const result = await handleBotMessage({
    platform: "web",
    chatId: `demo:${ip}:${locale}`,
    text: message,
    defaultLocale: locale,
  });

  return NextResponse.json(result, { headers: rateLimitHeaders(limit) });
}
