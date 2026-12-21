import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";

import { getAuthenticatedUserFromRequest } from "@/lib/auth";
import { getHistoryForUser } from "@/lib/history-store";
import {
  getPublicProfileByUserId,
  publishPublicProfile,
  unpublishPublicProfile,
  type PublicProfile,
} from "@/lib/public-profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getSiteUrl(request: NextRequest) {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? request.nextUrl.origin
  );
}

async function buildPayload(request: NextRequest, profile: PublicProfile | null) {
  if (!profile) {
    return { profile: null, url: null, qr: null };
  }

  const url = `${getSiteUrl(request)}/p/${profile.token}`;
  const qr = profile.published
    ? await QRCode.toDataURL(url, {
        width: 480,
        margin: 1,
        color: { dark: "#0f172a", light: "#ffffff" },
      })
    : null;

  return { profile, url, qr };
}

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const profile = await getPublicProfileByUserId(user.id);
  return NextResponse.json(await buildPayload(request, profile));
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const history = await getHistoryForUser(user.id);
  const latest = history[0];

  if (!latest?.result?.candidate) {
    return NextResponse.json(
      { error: "no_analysis", message: "Analyze a CV before publishing your profile." },
      { status: 400 }
    );
  }

  const profile = await publishPublicProfile({
    userId: user.id,
    fullName: user.fullName,
    targetRole: user.targetRole,
    result: latest.result,
  });

  return NextResponse.json(await buildPayload(request, profile));
}

export async function DELETE(request: NextRequest) {
  const user = await getAuthenticatedUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const removed = await unpublishPublicProfile(user.id);
  return NextResponse.json({ removed });
}
