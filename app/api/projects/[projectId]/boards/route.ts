import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { createBoard, listProjectBoards } from "@/lib/boards/board.service";
import { createBoardSchema } from "@/lib/validators/boards";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    const boards = await listProjectBoards(projectId, user.id);
    return NextResponse.json({ boards });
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
    const parsed = createBoardSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid board payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const board = await createBoard(projectId, user.id, parsed.data);
    return NextResponse.json({ board }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
