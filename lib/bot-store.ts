import "server-only";

import { existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

import { dbQuery, isDatabaseEnabled } from "@/lib/db";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/lib/i18n";

const BOT_USERS_FILE = join(process.cwd(), ".bot-users.json");

export type BotPlatform = "telegram" | "whatsapp" | "web";

type BotUser = {
  platform: BotPlatform;
  chatId: string;
  locale: Locale;
};

function readBotUsers(): BotUser[] {
  if (!existsSync(BOT_USERS_FILE)) {
    return [];
  }

  try {
    const parsed = JSON.parse(readFileSync(BOT_USERS_FILE, "utf-8")) as unknown;
    return Array.isArray(parsed) ? (parsed as BotUser[]) : [];
  } catch {
    return [];
  }
}

function writeBotUsers(users: BotUser[]) {
  writeFileSync(BOT_USERS_FILE, JSON.stringify(users, null, 2));
}

export async function getStoredBotLocale(
  platform: BotPlatform,
  chatId: string
): Promise<Locale | null> {
  if (isDatabaseEnabled()) {
    const result = await dbQuery<{ locale: string }>(
      "SELECT locale FROM smartcv_bot_users WHERE platform = $1 AND chat_id = $2 LIMIT 1",
      [platform, chatId]
    );
    const locale = result.rows[0]?.locale;
    return isLocale(locale) ? locale : null;
  }

  const user = readBotUsers().find(
    (item) => item.platform === platform && item.chatId === chatId
  );
  return isLocale(user?.locale) ? user.locale : null;
}

export async function getBotLocale(
  platform: BotPlatform,
  chatId: string
): Promise<Locale> {
  return (await getStoredBotLocale(platform, chatId)) ?? DEFAULT_LOCALE;
}

export async function setBotLocale(
  platform: BotPlatform,
  chatId: string,
  locale: Locale
): Promise<void> {
  if (isDatabaseEnabled()) {
    await dbQuery(
      `INSERT INTO smartcv_bot_users (platform, chat_id, locale, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (platform, chat_id) DO UPDATE SET locale = EXCLUDED.locale, updated_at = NOW()`,
      [platform, chatId, locale]
    );
    return;
  }

  const users = readBotUsers();
  const index = users.findIndex(
    (item) => item.platform === platform && item.chatId === chatId
  );

  if (index >= 0) {
    users[index] = { platform, chatId, locale };
  } else {
    users.push({ platform, chatId, locale });
  }

  writeBotUsers(users);
}
