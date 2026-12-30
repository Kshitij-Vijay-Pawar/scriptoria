import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthGuardError,
  requireAuth,
  requireProjectAccess,
} from "@/lib/auth/require-auth";
import {
  inviteCollaboratorByEmail,
  listProjectCollaborators,
  MAX_COLLABORATORS,
} from "@/lib/collaboration/collaboration.service";

const uuidSchema = z.string().uuid();
const inviteSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  role: z.enum(["commenter", "editor"]).default("commenter"),
});

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id, "commenter");

    const collaborators = await listProjectCollaborators(projectId);
    return NextResponse.json({
      collaborators,
      maxCollaborators: MAX_COLLABORATORS,
    });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load collaborators" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    // Only story owner can invite collaborators
    await requireProjectAccess(projectId, user.id, "owner");

    const body: unknown = await request.json();
    const parsed = inviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid invite details",
        },
        { status: 400 },
      );
    }

    const collaborator = await inviteCollaboratorByEmail({
      projectId,
      ownerId: user.id,
      ownerEmail: user.email,
      email: parsed.data.email,
      role: parsed.data.role,
    });

    return NextResponse.json({ collaborator }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to send collaborator invite" },
      { status: 500 },
    );
  }
}
