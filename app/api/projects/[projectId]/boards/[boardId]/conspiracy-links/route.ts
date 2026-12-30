import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import {
  createConspiracyLink,
  listConspiracyLinks,
} from "@/lib/boards/board.service";
import { createConspiracyLinkSchema } from "@/lib/validators/boards";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string; boardId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId, boardId } = await context.params;
    const links = await listConspiracyLinks(projectId, boardId, user.id);
    return NextResponse.json({ links });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string; boardId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId, boardId } = await context.params;
    const body = await request.json();
    const parsed = createConspiracyLinkSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid conspiracy link payload",
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const link = await createConspiracyLink(
      projectId,
      boardId,
      user.id,
      parsed.data,
    );
    return NextResponse.json({ link }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
