import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import { listAssets, uploadAsset } from "@/lib/visuals/asset.service";
import {
  assetApprovalStatusSchema,
  assetEntityTypeSchema,
} from "@/lib/validators/visuals";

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
    const entityTypeRaw = searchParams.get("entityType") ?? undefined;
    const approvalRaw = searchParams.get("approvalStatus") ?? undefined;

    const entityType = entityTypeRaw
      ? assetEntityTypeSchema.safeParse(entityTypeRaw).data
      : undefined;
    const approvalStatus = approvalRaw
      ? assetApprovalStatusSchema.safeParse(approvalRaw).data
      : undefined;

    const items = await listAssets(projectId, { entityType, approvalStatus });
    return NextResponse.json({ assets: items });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load visual assets" },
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

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required" },
        { status: 400 },
      );
    }

    const entityTypeParsed = assetEntityTypeSchema.safeParse(
      formData.get("entityType") ?? "moodboard",
    );
    const entityType = entityTypeParsed.success
      ? entityTypeParsed.data
      : "moodboard";

    const entityIdRaw = formData.get("entityId");
    const entityId =
      typeof entityIdRaw === "string" && uuidSchema.safeParse(entityIdRaw).success
        ? entityIdRaw
        : null;

    const categoryRaw = formData.get("category");
    const category =
      typeof categoryRaw === "string" && categoryRaw.trim()
        ? categoryRaw.trim().slice(0, 60)
        : "concept_art";

    const buffer = Buffer.from(await file.arrayBuffer());
    const asset = await uploadAsset({
      projectId,
      entityType,
      entityId,
      category,
      mimeType: file.type,
      buffer,
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 },
    );
  }
}
