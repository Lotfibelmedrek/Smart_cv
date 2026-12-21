import { NextRequest, NextResponse } from "next/server";

import { handleBotMessage } from "@/lib/bot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type TelegramUpdate = {
  message?: {
    chat?: { id?: number | string };
    from?: { language_code?: string };
    text?: string;
  };
  edited_message?: {
    chat?: { id?: number | string };
    from?: { language_code?: string };
    text?: string;
  };
};

function getToken() {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
}

async function sendTelegramMessage(chatId: string | number, text: string) {
  const token = getToken();
  if (!token) {
    return false;
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  });

  return response.ok;
}

export async function GET() {
  const token = getToken();
  if (!token) {
    return NextResponse.json({ configured: false, webhook: "/api/bot/telegram" });
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      cache: "no-store",
    });
    const payload = (await response.json()) as {
      ok?: boolean;
      result?: { username?: string; first_name?: string };
    };

    return NextResponse.json({
      configured: true,
      webhook: "/api/bot/telegram",
      username: payload.result?.username ?? null,
      name: payload.result?.first_name ?? null,
    });
  } catch {
    return NextResponse.json({ configured: true, webhook: "/api/bot/telegram", username: null });
  }
}

export async function POST(request: NextRequest) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (secret && request.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return NextResponse.json({ ok: false, error: "Invalid secret." }, { status: 401 });
  }

  const update = (await request.json().catch(() => null)) as TelegramUpdate | null;
  const message = update?.message ?? update?.edited_message;
  const chatId = message?.chat?.id;
  const text = message?.text;

  if (chatId === undefined || typeof text !== "string" || !text.trim()) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const defaultLocale =
    message?.from?.language_code?.startsWith("ar")
      ? "ar"
      : message?.from?.language_code?.startsWith("en")
        ? "en"
        : "fr";

  const result = await handleBotMessage({
    platform: "telegram",
    chatId: String(chatId),
    text,
    defaultLocale,
  });

  await sendTelegramMessage(chatId, result.text).catch(() => false);

  return NextResponse.json({ ok: true });
}
