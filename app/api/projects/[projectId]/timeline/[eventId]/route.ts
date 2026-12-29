import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import {
  deleteTimelineEvent,
  updateTimelineEvent,
} from "@/lib/story-bible/timeline.service";
import { updateTimelineEventSchema } from "@/lib/validators/story-bible";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ projectId: string; eventId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, eventId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(eventId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const body: unknown = await request.json();
    const parsed = updateTimelineEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const event = await updateTimelineEvent(projectId, eventId, parsed.data);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    return NextResponse.json({ event });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, eventId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(eventId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const deleted = await deleteTimelineEvent(projectId, eventId);
    if (!deleted) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete event" }, { status: 500 });
  }
}
