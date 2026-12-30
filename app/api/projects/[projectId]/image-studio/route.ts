import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import {
  generateStudioImage,
  getImageStudioData,
  markAssetApprovedReference,
} from "@/lib/visuals/image-studio.service";
import { imageStudioGenerateSchema } from "@/lib/validators/ai";

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const data = await getImageStudioData(projectId, session.user.id);
    if (!data) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json(data);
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
    const json = await req.json();
    const parsed = imageStudioGenerateSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const result = await generateStudioImage(
      projectId,
      session.user.id,
      parsed.data,
    );
    if (!result) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const body = (await req.json()) as { assetId?: string };
    if (!body.assetId) {
      return NextResponse.json({ error: "assetId required" }, { status: 400 });
    }
    const updated = await markAssetApprovedReference(
      projectId,
      session.user.id,
      body.assetId,
    );
    if (!updated) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    return toErrorResponse(err);
  }
}
