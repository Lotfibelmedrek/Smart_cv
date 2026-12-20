-- Smart_cv PostgreSQL schema
-- Created automatically by the app on first request (see lib/db.ts).
-- You can also run this file manually in the Supabase SQL editor or with:
--   psql "$DATABASE_URL" -f db/schema.sql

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
