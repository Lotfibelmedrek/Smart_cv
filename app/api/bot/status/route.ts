import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
    "https://smart-cv-tau-olive.vercel.app"
  );
}

export async function GET() {
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  let telegramUsername: string | null = null;

  if (telegramToken) {
    try {
      const response = await fetch(
        `https://api.telegram.org/bot${telegramToken}/getMe`,
        { cache: "no-store" }
      );
      const payload = (await response.json()) as {
        ok?: boolean;
        result?: { username?: string };
      };
      telegramUsername = payload.result?.username ?? null;
    } catch {
      telegramUsername = null;
    }
  }

  const baseUrl = siteUrl();

  return NextResponse.json({
    demo: true,
    telegram: {
      configured: Boolean(telegramToken),
      username: telegramUsername,
      webhookUrl: `${baseUrl}/api/bot/telegram`,
      secretConfigured: Boolean(process.env.TELEGRAM_WEBHOOK_SECRET?.trim()),
    },
    whatsapp: {
      configured: Boolean(
        process.env.WHATSAPP_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
      ),
      webhookUrl: `${baseUrl}/api/bot/whatsapp`,
      verifyTokenConfigured: Boolean(process.env.WHATSAPP_VERIFY_TOKEN?.trim()),
      appSecretConfigured: Boolean(process.env.WHATSAPP_APP_SECRET?.trim()),
    },
  });
}
