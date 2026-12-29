import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { getSignedAssetUrl } from "@/lib/storage/s3-client";
import {
  deleteAsset,
  requireAssetAccess,
  updateAsset,
} from "@/lib/visuals/asset.service";
import { updateAssetSchema } from "@/lib/validators/visuals";

const uuidSchema = z.string().uuid();

type RouteContext = { params: Promise<{ assetId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { assetId } = await context.params;
    if (!uuidSchema.safeParse(assetId).success) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const asset = await requireAssetAccess(assetId, user.id);
    const signedUrl =
      asset.generationStatus === "ready"
        ? await getSignedAssetUrl(asset.storageKey)
        : null;

    return NextResponse.json({ asset: { ...asset, signedUrl } });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load asset" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { assetId } = await context.params;
    if (!uuidSchema.safeParse(assetId).success) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const body: unknown = await request.json();
    const parsed = updateAssetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const asset = await updateAsset(assetId, user.id, parsed.data);
    return NextResponse.json({ asset });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update asset" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { assetId } = await context.params;
    if (!uuidSchema.safeParse(assetId).success) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const deleted = await deleteAsset(assetId, user.id);
    if (!deleted) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to delete asset" },
      { status: 500 },
    );
  }
}
