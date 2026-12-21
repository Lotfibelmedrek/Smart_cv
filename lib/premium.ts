import "server-only";

import { existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

import { dbQuery, isDatabaseEnabled } from "@/lib/db";
import type { BillingInterval, PlanId } from "@/lib/plans";

const SUBSCRIPTIONS_FILE = join(process.cwd(), ".subscriptions.json");

export type { BillingInterval, PlanId } from "@/lib/plans";

export interface Subscription {
  userId: string;
  plan: PlanId;
  status: "inactive" | "active" | "canceled" | "expired";
  interval: BillingInterval;
  provider: string | null;
  providerRef: string | null;
  startedAt: string | null;
  expiresAt: string | null;
}

type DbSubscriptionRow = {
  user_id: string;
  plan: string;
  status: string;
  interval: string;
  provider: string | null;
  provider_ref: string | null;
  started_at: Date | string | null;
  expires_at: Date | string | null;
};

function toIso(value: Date | string | null): string | null {
  if (!value) {
    return null;
  }
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function normalizePlan(value: string): PlanId {
  return value === "pro" || value === "proPlus" ? value : "free";
}

function mapRow(row: DbSubscriptionRow): Subscription {
  return {
    userId: row.user_id,
    plan: normalizePlan(row.plan),
    status:
      row.status === "active" || row.status === "canceled" || row.status === "expired"
        ? row.status
        : "inactive",
    interval: row.interval === "year" ? "year" : "month",
    provider: row.provider,
    providerRef: row.provider_ref,
    startedAt: toIso(row.started_at),
    expiresAt: toIso(row.expires_at),
  };
}

const FREE_SUBSCRIPTION: Subscription = {
  userId: "",
  plan: "free",
  status: "inactive",
  interval: "month",
  provider: null,
  providerRef: null,
  startedAt: null,
  expiresAt: null,
};

function readSubscriptions(): Subscription[] {
  if (!existsSync(SUBSCRIPTIONS_FILE)) {
    return [];
  }

  try {
    const parsed = JSON.parse(readFileSync(SUBSCRIPTIONS_FILE, "utf-8")) as unknown;
    return Array.isArray(parsed) ? (parsed as Subscription[]) : [];
  } catch {
    return [];
  }
}

function writeSubscriptions(subscriptions: Subscription[]) {
  writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify(subscriptions, null, 2));
}

export function isSubscriptionActive(subscription: Subscription | null): boolean {
  if (!subscription || subscription.plan === "free" || subscription.status !== "active") {
    return false;
  }

  if (!subscription.expiresAt) {
    return true;
  }

  return new Date(subscription.expiresAt).getTime() > Date.now();
}

export async function getSubscription(userId: string): Promise<Subscription> {
  if (isDatabaseEnabled()) {
    const result = await dbQuery<DbSubscriptionRow>(
      "SELECT * FROM smartcv_subscriptions WHERE user_id = $1 LIMIT 1",
      [userId]
    );

    if (!result.rows[0]) {
      return { ...FREE_SUBSCRIPTION, userId };
    }

    const subscription = mapRow(result.rows[0]);
    if (subscription.status === "active" && !isSubscriptionActive(subscription)) {
      await dbQuery(
        "UPDATE smartcv_subscriptions SET status = 'expired', updated_at = NOW() WHERE user_id = $1",
        [userId]
      );
      return { ...subscription, status: "expired" };
    }

    return subscription;
  }

  const subscription =
    readSubscriptions().find((item) => item.userId === userId) ?? null;

  if (!subscription) {
    return { ...FREE_SUBSCRIPTION, userId };
  }

  if (subscription.status === "active" && !isSubscriptionActive(subscription)) {
    return { ...subscription, status: "expired" };
  }

  return subscription;
}

export async function activateSubscription(input: {
  userId: string;
  plan: Exclude<PlanId, "free">;
  interval: BillingInterval;
  provider?: string;
  providerRef?: string;
  days?: number;
}): Promise<Subscription> {
  const days = input.days ?? (input.interval === "year" ? 365 : 30);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const subscription: Subscription = {
    userId: input.userId,
    plan: input.plan,
    status: "active",
    interval: input.interval,
    provider: input.provider ?? "demo",
    providerRef: input.providerRef ?? null,
    startedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  if (isDatabaseEnabled()) {
    const result = await dbQuery<DbSubscriptionRow>(
      `INSERT INTO smartcv_subscriptions
         (user_id, plan, status, interval, provider, provider_ref, started_at, expires_at, updated_at)
       VALUES ($1, $2, 'active', $3, $4, $5, $6, $7, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         plan = EXCLUDED.plan,
         status = 'active',
         interval = EXCLUDED.interval,
         provider = EXCLUDED.provider,
         provider_ref = EXCLUDED.provider_ref,
         started_at = EXCLUDED.started_at,
         expires_at = EXCLUDED.expires_at,
         updated_at = NOW()
       RETURNING *`,
      [
        input.userId,
        input.plan,
        input.interval,
        subscription.provider,
        subscription.providerRef,
        subscription.startedAt,
        subscription.expiresAt,
      ]
    );

    return mapRow(result.rows[0]);
  }

  const subscriptions = readSubscriptions();
  const index = subscriptions.findIndex((item) => item.userId === input.userId);
  if (index >= 0) {
    subscriptions[index] = subscription;
  } else {
    subscriptions.push(subscription);
  }
  writeSubscriptions(subscriptions);

  return subscription;
}
