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

-- Offres d'emploi (observatoire du marché + matching sémantique).
-- Les embeddings sont stockés en JSONB ; la similarité cosinus est calculée
-- par l'application (compatible pgvector si tu veux passer à l'échelle).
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
  category TEXT NOT NULL DEFAULT 'informatique',
  embedding JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT smartcv_jobs_unique_offer UNIQUE (title, company, posted_at)
);

ALTER TABLE smartcv_jobs
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'informatique';

CREATE INDEX IF NOT EXISTS smartcv_jobs_posted_idx
  ON smartcv_jobs (posted_at DESC);
CREATE INDEX IF NOT EXISTS smartcv_jobs_wilaya_idx
  ON smartcv_jobs (wilaya);
CREATE INDEX IF NOT EXISTS smartcv_jobs_category_idx
  ON smartcv_jobs (category);
