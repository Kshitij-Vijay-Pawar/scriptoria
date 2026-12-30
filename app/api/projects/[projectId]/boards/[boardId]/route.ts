import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import {
  deleteBoard,
  getBoardById,
  updateBoard,
} from "@/lib/boards/board.service";
import { updateBoardSchema } from "@/lib/validators/boards";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string; boardId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId, boardId } = await context.params;
    const board = await getBoardById(projectId, boardId, user.id);
    if (!board) {
      return NextResponse.json({ error: "Board not found" }, { status: 404 });
    }
    return NextResponse.json({ board });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ projectId: string; boardId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId, boardId } = await context.params;
    const body = await request.json();
    const parsed = updateBoardSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const board = await updateBoard(projectId, boardId, user.id, parsed.data);
    if (!board) {
      return NextResponse.json({ error: "Board not found" }, { status: 404 });
    }
    return NextResponse.json({ board });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ projectId: string; boardId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId, boardId } = await context.params;
    const deleted = await deleteBoard(projectId, boardId, user.id);
    if (!deleted) {
      return NextResponse.json({ error: "Board not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
