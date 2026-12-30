import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { getOptionalUserId } from "@/lib/auth/require-auth";
import { db } from "@/lib/db";
import { profiles } from "@/lib/db/schema";

const RESERVED_USERNAMES = new Set([
  "studio",
  "feed",
  "login",
  "register",
  "settings",
  "api",
  "launch",
  "admin",
  "support",
  "help",
  "about",
  "forgot-password",
  "reset-password",
]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const raw = searchParams.get("username") ?? "";
    const normalized = raw.trim().replace(/^@/, "").toLowerCase();

    if (!normalized || normalized.length < 3 || normalized.length > 30) {
      return NextResponse.json({
        available: false,
        normalized,
        reason: "Username must be 3–30 characters.",
      });
    }

    if (!/^[a-z0-9_]+$/.test(normalized)) {
      return NextResponse.json({
        available: false,
        normalized,
        reason: "Only letters, numbers, and underscores are allowed.",
      });
    }

    if (RESERVED_USERNAMES.has(normalized)) {
      return NextResponse.json({
        available: false,
        normalized,
        reason: "This username is reserved. Please choose another.",
      });
    }

    const viewerId = await getOptionalUserId();
    const whereCond = viewerId
      ? and(eq(profiles.handle, normalized), ne(profiles.id, viewerId))
      : eq(profiles.handle, normalized);

    const [existing] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(whereCond)
      .limit(1);

    if (existing) {
      return NextResponse.json({
        available: false,
        normalized,
        reason: `@${normalized} is already taken.`,
      });
    }

    return NextResponse.json({
      available: true,
      normalized,
    });
  } catch {
    return NextResponse.json(
      { available: false, normalized: "", reason: "Could not check username." },
      { status: 500 },
    );
  }
}
