import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import { generateEmbedding } from "@/lib/ai/memory/embedding.service";
import { db } from "@/lib/db";
import { memoryEntries } from "@/lib/db/schema";
import { updateMemorySchema } from "@/lib/validators/memory";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ projectId: string; memoryId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, memoryId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(memoryId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const body: unknown = await request.json();
    const parsed = updateMemorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const embedding = parsed.data.content
      ? await generateEmbedding(parsed.data.content)
      : undefined;

    const [updated] = await db
      .update(memoryEntries)
      .set({
        ...parsed.data,
        ...(embedding !== undefined ? { embedding } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(memoryEntries.id, memoryId),
          eq(memoryEntries.projectId, projectId),
          eq(memoryEntries.userId, user.id),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Memory not found" }, { status: 404 });
    }

    return NextResponse.json({ memory: updated });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update memory" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, memoryId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(memoryId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const deleted = await db
      .delete(memoryEntries)
      .where(
        and(
          eq(memoryEntries.id, memoryId),
          eq(memoryEntries.projectId, projectId),
          eq(memoryEntries.userId, user.id),
        ),
      )
      .returning({ id: memoryEntries.id });

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Memory not found" }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to delete memory" },
      { status: 500 },
    );
  }
}
