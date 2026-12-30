import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError, requireAuth } from "@/lib/auth/require-auth";
import { respondToInvite } from "@/lib/collaboration/collaboration.service";

const respondSchema = z.object({
  action: z.enum(["accept", "decline"]),
});

type RouteContext = { params: Promise<{ token: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { token } = await context.params;
    const body: unknown = await request.json();
    const parsed = respondSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const result = await respondToInvite({
      token,
      userId: user.id,
      userEmail: user.email,
      action: parsed.data.action,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to respond to invite" },
      { status: 500 },
    );
  }
}
