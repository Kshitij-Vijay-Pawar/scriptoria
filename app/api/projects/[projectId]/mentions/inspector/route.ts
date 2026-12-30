import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { getEntityInspectorData } from "@/lib/mentions/mentions.service";
import { mentionEntityTypeSchema } from "@/lib/validators/mentions";

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    const url = new URL(request.url);
    const rawType = url.searchParams.get("entityType");
    const entityId = url.searchParams.get("entityId");

    const parsedType = mentionEntityTypeSchema.safeParse(rawType);
    if (!parsedType.success || !entityId) {
      return NextResponse.json(
        { error: "entityType and entityId are required" },
        { status: 400 },
      );
    }

    const entity = await getEntityInspectorData(
      projectId,
      user.id,
      parsedType.data,
      entityId,
    );

    if (!entity) {
      return NextResponse.json({ error: "Entity not found" }, { status: 404 });
    }

    return NextResponse.json({ entity });
  } catch (error) {
    return toErrorResponse(error);
  }
}
