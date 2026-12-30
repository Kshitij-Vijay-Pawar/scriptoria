import { NextResponse } from "next/server";
import { AuthGuardError } from "@/lib/auth/errors";
import {
  getOptionalUserId,
  requireAuth,
  requireProjectAccess,
} from "@/lib/auth/require-auth";
import {
  listRecentLaunches,
  publishScriptLaunch,
} from "@/lib/social/launch.service";
import { publishLaunchSchema } from "@/lib/validators/v2";

export async function GET() {
  try {
    const viewerId = await getOptionalUserId();
    const launches = await listRecentLaunches(30, viewerId);
    return NextResponse.json({ launches });
  } catch {
    return NextResponse.json(
      { error: "Failed to load launches" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth();
    const body: unknown = await request.json();
    const parsed = publishLaunchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    await requireProjectAccess(parsed.data.projectId, user.id);
    const launch = await publishScriptLaunch(user.id, parsed.data);
    return NextResponse.json({ launch }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to publish script launch" },
      { status: 500 },
    );
  }
}
