import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthGuardError,
  requireAuth,
  requireProjectRole,
} from "@/lib/auth/require-auth";
import {
  createSceneReviewNote,
  deleteReviewNote,
  listSceneReviewNotes,
  toggleResolveReviewNote,
} from "@/lib/collaboration/collaboration.service";

const uuidSchema = z.string().uuid();

const createNoteSchema = z.object({
  sceneId: z.string().uuid(),
  lineNumber: z.number().int().min(1),
  lineExcerpt: z.string().max(300).nullable().optional(),
  content: z.string().trim().min(1, "Note cannot be empty").max(2000),
});

const patchNoteSchema = z.object({
  noteId: z.string().uuid(),
  resolved: z.boolean(),
});

const deleteNoteSchema = z.object({
  noteId: z.string().uuid(),
});

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    await requireProjectRole(projectId, user.id, "commenter");

    const { searchParams } = new URL(request.url);
    const sceneId = searchParams.get("sceneId") ?? undefined;
    if (sceneId && !uuidSchema.safeParse(sceneId).success) {
      return NextResponse.json({ error: "Invalid sceneId" }, { status: 400 });
    }

    const notes = await listSceneReviewNotes(projectId, sceneId);
    return NextResponse.json({ notes });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load review notes" },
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
    // Commenters, Editors, and Owners can all leave line-referenced notes
    await requireProjectRole(projectId, user.id, "commenter");

    const body: unknown = await request.json();
    const parsed = createNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid note" },
        { status: 400 },
      );
    }

    const note = await createSceneReviewNote({
      projectId,
      sceneId: parsed.data.sceneId,
      authorId: user.id,
      lineNumber: parsed.data.lineNumber,
      lineExcerpt: parsed.data.lineExcerpt ?? null,
      content: parsed.data.content,
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to create note" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    await requireProjectRole(projectId, user.id, "commenter");

    const body: unknown = await request.json();
    const parsed = patchNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const note = await toggleResolveReviewNote(
      projectId,
      parsed.data.noteId,
      parsed.data.resolved,
    );
    return NextResponse.json({ note });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update note" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const { role } = await requireProjectRole(projectId, user.id, "commenter");

    const body: unknown = await request.json();
    const parsed = deleteNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid noteId" }, { status: 400 });
    }

    await deleteReviewNote(
      projectId,
      parsed.data.noteId,
      user.id,
      role === "owner",
    );
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to delete note" },
      { status: 500 },
    );
  }
}
