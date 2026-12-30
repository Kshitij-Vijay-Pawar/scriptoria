import { NextResponse } from "next/server";
import { AuthGuardError, requireAuth } from "@/lib/auth/require-auth";
import { listPendingInvitesForEmail } from "@/lib/collaboration/collaboration.service";

export async function GET() {
  try {
    const { user } = await requireAuth();
    const invites = await listPendingInvitesForEmail(user.email);
    return NextResponse.json({ invites });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load invites" },
      { status: 500 },
    );
  }
}
