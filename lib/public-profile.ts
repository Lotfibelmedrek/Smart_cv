import "server-only";

import { randomBytes } from "crypto";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

import { dbQuery, isDatabaseEnabled } from "@/lib/db";
import type { CVResult } from "@/lib/types";

const PROFILES_FILE = join(process.cwd(), ".public-profiles.json");

export interface PublicProfileMatch {
  title: string;
  company: string;
  score: number;
  skills_match: string[];
}

export interface PublicProfile {
  token: string;
  userId: string;
  displayName: string;
  level: string;
  score: number;
  skills: string[];
  summary: string;
  targetRole: string | null;
  topMatches: PublicProfileMatch[];
  views: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

type DbProfileRow = {
  token: string;
  user_id: string;
  display_name: string;
  level: string;
  score: number;
  skills: unknown;
  summary: string;
  target_role: string | null;
  top_matches: unknown;
  views: number;
  published: boolean;
  created_at: Date | string;
  updated_at: Date | string;
};

function toIso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function parseMatches(value: unknown): PublicProfileMatch[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => ({
      title: typeof item.title === "string" ? item.title : "",
      company: typeof item.company === "string" ? item.company : "",
      score: typeof item.score === "number" ? item.score : 0,
      skills_match: parseStringArray(item.skills_match),
    }))
    .filter((item) => item.title.length > 0);
}

function mapRow(row: DbProfileRow): PublicProfile {
  return {
    token: row.token,
    userId: row.user_id,
    displayName: row.display_name,
    level: row.level,
    score: row.score,
    skills: parseStringArray(row.skills),
    summary: row.summary,
    targetRole: row.target_role,
    topMatches: parseMatches(row.top_matches),
    views: row.views,
    published: row.published,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function readProfiles(): PublicProfile[] {
  if (!existsSync(PROFILES_FILE)) {
    return [];
  }

  try {
    const parsed = JSON.parse(readFileSync(PROFILES_FILE, "utf-8")) as unknown;
    return Array.isArray(parsed) ? (parsed as PublicProfile[]) : [];
  } catch {
    return [];
  }
}

function writeProfiles(profiles: PublicProfile[]) {
  writeFileSync(PROFILES_FILE, JSON.stringify(profiles, null, 2));
}

function buildFields(input: {
  fullName: string;
  targetRole: string | null;
  result: CVResult;
}) {
  const candidate = input.result.candidate;

  return {
    displayName: input.fullName.trim() || candidate.name || "Candidat Smart CV",
    level: candidate.level,
    score: Math.round(candidate.score),
    skills: candidate.skills.slice(0, 14),
    summary: candidate.summary.slice(0, 600),
    targetRole: input.targetRole || null,
    topMatches: input.result.matches.slice(0, 4).map((match) => ({
      title: match.title,
      company: match.company,
      score: Math.round(match.score),
      skills_match: match.skills_match.slice(0, 6),
    })),
  };
}

export async function getPublicProfileByUserId(userId: string): Promise<PublicProfile | null> {
  if (isDatabaseEnabled()) {
    const result = await dbQuery<DbProfileRow>(
      "SELECT * FROM smartcv_public_profiles WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  return readProfiles().find((profile) => profile.userId === userId) ?? null;
}

export async function getPublicProfileByToken(
  token: string,
  options: { incrementViews?: boolean } = {}
): Promise<PublicProfile | null> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(token)) {
    return null;
  }

  if (isDatabaseEnabled()) {
    const result = options.incrementViews
      ? await dbQuery<DbProfileRow>(
          `UPDATE smartcv_public_profiles
             SET views = views + 1
           WHERE token = $1 AND published = TRUE
           RETURNING *`,
          [token]
        )
      : await dbQuery<DbProfileRow>(
          "SELECT * FROM smartcv_public_profiles WHERE token = $1 AND published = TRUE LIMIT 1",
          [token]
        );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  const profiles = readProfiles();
  const index = profiles.findIndex((profile) => profile.token === token && profile.published);
  if (index === -1) {
    return null;
  }

  if (options.incrementViews) {
    profiles[index] = { ...profiles[index], views: profiles[index].views + 1 };
    writeProfiles(profiles);
  }

  return profiles[index];
}

export async function publishPublicProfile(input: {
  userId: string;
  fullName: string;
  targetRole: string | null;
  result: CVResult;
}): Promise<PublicProfile> {
  const fields = buildFields(input);
  const now = new Date().toISOString();

  if (isDatabaseEnabled()) {
    const existing = await dbQuery<{ token: string }>(
      "SELECT token FROM smartcv_public_profiles WHERE user_id = $1 LIMIT 1",
      [input.userId]
    );
    const token = existing.rows[0]?.token ?? randomBytes(9).toString("base64url");

    const result = await dbQuery<DbProfileRow>(
      `INSERT INTO smartcv_public_profiles
         (token, user_id, display_name, level, score, skills, summary, target_role, top_matches, published, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9::jsonb, TRUE, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         level = EXCLUDED.level,
         score = EXCLUDED.score,
         skills = EXCLUDED.skills,
         summary = EXCLUDED.summary,
         target_role = EXCLUDED.target_role,
         top_matches = EXCLUDED.top_matches,
         published = TRUE,
         updated_at = NOW()
       RETURNING *`,
      [
        token,
        input.userId,
        fields.displayName,
        fields.level,
        fields.score,
        JSON.stringify(fields.skills),
        fields.summary,
        fields.targetRole,
        JSON.stringify(fields.topMatches),
      ]
    );

    return mapRow(result.rows[0]);
  }

  const profiles = readProfiles();
  const index = profiles.findIndex((profile) => profile.userId === input.userId);
  const previous = index >= 0 ? profiles[index] : null;
  const profile: PublicProfile = {
    token: previous?.token ?? randomBytes(9).toString("base64url"),
    userId: input.userId,
    ...fields,
    views: previous?.views ?? 0,
    published: true,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };

  if (index >= 0) {
    profiles[index] = profile;
  } else {
    profiles.push(profile);
  }
  writeProfiles(profiles);

  return profile;
}

export async function unpublishPublicProfile(userId: string): Promise<boolean> {
  if (isDatabaseEnabled()) {
    const result = await dbQuery(
      "UPDATE smartcv_public_profiles SET published = FALSE, updated_at = NOW() WHERE user_id = $1",
      [userId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  const profiles = readProfiles();
  const index = profiles.findIndex((profile) => profile.userId === userId);
  if (index === -1) {
    return false;
  }

  profiles[index] = {
    ...profiles[index],
    published: false,
    updatedAt: new Date().toISOString(),
  };
  writeProfiles(profiles);
  return true;
}
