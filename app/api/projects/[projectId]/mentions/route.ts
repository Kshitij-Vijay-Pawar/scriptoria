import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import {
  createEntityAlias,
  searchMentionableEntities,
} from "@/lib/mentions/mentions.service";
import {
  createAliasSchema,
  mentionEntityTypeSchema,
} from "@/lib/validators/mentions";

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    const url = new URL(request.url);
    const rawType = url.searchParams.get("entityType");
    const query = url.searchParams.get("q") ?? "";

    const parsedType = rawType
      ? mentionEntityTypeSchema.safeParse(rawType)
      : null;
    if (parsedType && !parsedType.success) {
      return NextResponse.json(
        { error: "Invalid entityType parameter" },
        { status: 400 },
      );
    }

    const candidates = await searchMentionableEntities(projectId, user.id, {
      entityType: parsedType?.data,
      query,
    });

    return NextResponse.json({ candidates });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    const body = await request.json();
    const parsed = createAliasSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid alias payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const alias = await createEntityAlias(projectId, user.id, parsed.data);
    return NextResponse.json({ alias }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
