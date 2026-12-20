import "server-only";

import { Pool, type QueryResult, type QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __smartCvPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __smartCvSchemaPromise: Promise<void> | undefined;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS smartcv_users (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  dream_company TEXT,
  target_role TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS smartcv_history (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  version TEXT NOT NULL,
  date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  filename TEXT NOT NULL,
  score INTEGER NOT NULL,
  level TEXT NOT NULL,
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  delta INTEGER,
  top_match JSONB,
  result JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS smartcv_history_user_date_idx
  ON smartcv_history (user_id, date DESC);

CREATE TABLE IF NOT EXISTS smartcv_jobs (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  wilaya TEXT NOT NULL,
  contract_type TEXT NOT NULL DEFAULT 'CDI',
  level TEXT NOT NULL DEFAULT 'Mid',
  salary_min INTEGER NOT NULL DEFAULT 0,
  salary_max INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'DZD',
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'seed',
  url TEXT,
  posted_at DATE NOT NULL DEFAULT CURRENT_DATE,
  embedding JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT smartcv_jobs_unique_offer UNIQUE (title, company, posted_at)
);

CREATE INDEX IF NOT EXISTS smartcv_jobs_posted_idx
  ON smartcv_jobs (posted_at DESC);
CREATE INDEX IF NOT EXISTS smartcv_jobs_wilaya_idx
  ON smartcv_jobs (wilaya);
`;

const DATABASE_URL_ENV_KEYS = [
  "DATABASE_URL",
  // Injectées automatiquement par l'intégration Supabase de Vercel
  "POSTGRES_URL",
  "POSTGRES_URL_NON_POOLING",
  "SUPABASE_DB_URL",
] as const;

export function getDatabaseUrl(): string | null {
  for (const key of DATABASE_URL_ENV_KEYS) {
    const value = process.env[key]?.trim();
    if (value) {
      return value;
    }
  }

  return null;
}

export function isDatabaseEnabled() {
  return getDatabaseUrl() !== null;
}

/**
 * node-postgres v3 treats `sslmode=require` as `verify-full`, which fails with
 * Supabase's pooler certificate chain. We strip `sslmode` and configure TLS
 * explicitly through the Pool `ssl` option instead.
 */
function stripSslMode(rawUrl: string) {
  try {
    const url = new URL(rawUrl);
    url.searchParams.delete("sslmode");
    return url.toString();
  } catch {
    return rawUrl;
  }
}

function createPool() {
  const rawConnectionString = getDatabaseUrl()!;
  const requiresSsl = /sslmode=(require|verify-ca|verify-full)|supabase\.(co|com)|neon\.tech/i.test(
    rawConnectionString
  );
  const connectionString = requiresSsl ? stripSslMode(rawConnectionString) : rawConnectionString;
  const max = Number(process.env.DATABASE_POOL_MAX ?? 5);

  return new Pool({
    connectionString,
    max: Number.isFinite(max) && max > 0 ? Math.trunc(max) : 5,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
}

export function getPool() {
  if (!global.__smartCvPool) {
    global.__smartCvPool = createPool();
  }

  return global.__smartCvPool;
}

/**
 * Creates the tables on first use. Safe to call on every request:
 * the promise is cached per process and retried if it failed.
 */
export async function ensureSchema() {
  if (!global.__smartCvSchemaPromise) {
    global.__smartCvSchemaPromise = getPool()
      .query(SCHEMA_SQL)
      .then(() => undefined)
      .catch((err) => {
        global.__smartCvSchemaPromise = undefined;
        throw err;
      });
  }

  await global.__smartCvSchemaPromise;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  await ensureSchema();
  return getPool().query<T>(text, params);
}
