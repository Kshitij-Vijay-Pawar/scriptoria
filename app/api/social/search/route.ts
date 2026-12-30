import { NextResponse } from "next/server";
import { getOptionalUserId } from "@/lib/auth/require-auth";
import { searchWriters } from "@/lib/social/launch.service";

export async function GET(request: Request) {
  try {
    const viewerId = await getOptionalUserId();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? "";
    const writers = await searchWriters(q, viewerId, 12);
    return NextResponse.json({ writers });
  } catch {
    return NextResponse.json(
      { error: "Failed to search writers" },
      { status: 500 },
    );
  }
}
