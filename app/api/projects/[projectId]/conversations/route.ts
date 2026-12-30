import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import {
  createProjectConversation,
  deleteProjectConversation,
  listProjectConversations,
} from "@/lib/ai/conversations/conversation.service";
import { createConversationSchema } from "@/lib/validators/ai";

const deleteConversationSchema = z.object({
  conversationId: z.string().uuid(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const conversations = await listProjectConversations(
      projectId,
      session.user.id,
    );
    if (!conversations) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ conversations });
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
    const parsed = createConversationSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const created = await createProjectConversation(
      projectId,
      session.user.id,
      parsed.data,
    );
    if (!created) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const json = await req.json();
    const parsed = deleteConversationSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const deleted = await deleteProjectConversation(
      projectId,
      session.user.id,
      parsed.data.conversationId,
    );
    if (!deleted) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
