import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import { generateEmbedding } from "@/lib/ai/memory/embedding.service";
import { db } from "@/lib/db";
import { memoryEntries } from "@/lib/db/schema";
import {
  createCanonicalMemorySchema,
  memoryStatusSchema,
  memoryTypeSchema,
} from "@/lib/validators/memory";

const uuidSchema = z.string().uuid();

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const { searchParams } = new URL(request.url);
    const statusRaw = searchParams.get("status") ?? undefined;
    const typeRaw = searchParams.get("memoryType") ?? undefined;

    const conditions = [
      eq(memoryEntries.projectId, projectId),
      eq(memoryEntries.userId, user.id),
    ];

    if (statusRaw) {
      const parsedStatus = memoryStatusSchema.safeParse(statusRaw);
      if (parsedStatus.success) {
        conditions.push(eq(memoryEntries.status, parsedStatus.data));
      }
    }
    if (typeRaw) {
      const parsedType = memoryTypeSchema.safeParse(typeRaw);
      if (parsedType.success) {
        conditions.push(eq(memoryEntries.memoryType, parsedType.data));
      }
    }

    const memories = await db
      .select()
      .from(memoryEntries)
      .where(and(...conditions))
      .orderBy(desc(memoryEntries.updatedAt));

    return NextResponse.json({ memories });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load memories" },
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
    await requireProjectAccess(projectId, user.id);

    const body: unknown = await request.json();
    const parsed = createCanonicalMemorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const embedding = await generateEmbedding(parsed.data.content);

    const [memory] = await db
      .insert(memoryEntries)
      .values({
        projectId,
        userId: user.id,
        memoryType: parsed.data.memoryType,
        content: parsed.data.content,
        status: "approved",
        sourceSceneId: parsed.data.sourceSceneId ?? null,
        confidence: 1.0,
        embedding,
      })
      .returning();

    return NextResponse.json({ memory }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to create canonical memory" },
      { status: 500 },
    );
  }
}
