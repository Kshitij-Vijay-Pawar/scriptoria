import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import {
  createCharacterArc,
  createForeshadowingItem,
  createPlotThread,
  createStorySecret,
  getProjectTrackersBundle,
  upsertSecretKnowledgeState,
} from "@/lib/story/trackers.service";
import {
  createCharacterArcSchema,
  createForeshadowingSchema,
  createPlotThreadSchema,
  createSecretSchema,
  upsertSecretKnowledgeSchema,
} from "@/lib/validators/trackers";

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const bundle = await getProjectTrackersBundle(projectId, session.user.id);
    if (!bundle) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json(bundle);
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const body = (await req.json()) as { kind?: string; payload?: unknown };

    switch (body.kind) {
      case "secret": {
        const parsed = createSecretSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        }
        const created = await createStorySecret(projectId, session.user.id, parsed.data);
        if (!created) return NextResponse.json({ error: "Project not found" }, { status: 404 });
        return NextResponse.json(created, { status: 201 });
      }
      case "secret_knowledge": {
        const parsed = upsertSecretKnowledgeSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        }
        const updated = await upsertSecretKnowledgeState(
          projectId,
          session.user.id,
          parsed.data,
        );
        if (!updated) return NextResponse.json({ error: "Project not found" }, { status: 404 });
        return NextResponse.json(updated, { status: 200 });
      }
      case "plot_thread": {
        const parsed = createPlotThreadSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        }
        const created = await createPlotThread(projectId, session.user.id, parsed.data);
        if (!created) return NextResponse.json({ error: "Project not found" }, { status: 404 });
        return NextResponse.json(created, { status: 201 });
      }
      case "foreshadowing": {
        const parsed = createForeshadowingSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        }
        const created = await createForeshadowingItem(
          projectId,
          session.user.id,
          parsed.data,
        );
        if (!created) return NextResponse.json({ error: "Project not found" }, { status: 404 });
        return NextResponse.json(created, { status: 201 });
      }
      case "character_arc": {
        const parsed = createCharacterArcSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        }
        const created = await createCharacterArc(projectId, session.user.id, parsed.data);
        if (!created) return NextResponse.json({ error: "Project not found" }, { status: 404 });
        return NextResponse.json(created, { status: 201 });
      }
      default:
        return NextResponse.json({ error: "Unsupported tracker kind" }, { status: 400 });
    }
  } catch (err) {
    return toErrorResponse(err);
  }
}
