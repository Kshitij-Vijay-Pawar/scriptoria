import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import {
  appendConversationExchange,
  getConversationMessages,
  toggleMessageFlag,
} from "@/lib/ai/conversations/conversation.service";
import { sendConversationMessageSchema } from "@/lib/validators/ai";

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string; conversationId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId, conversationId } = await context.params;
    const result = await getConversationMessages(
      projectId,
      session.user.id,
      conversationId,
    );
    if (!result) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string; conversationId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId, conversationId } = await context.params;
    const json = await req.json();
    const parsed = sendConversationMessageSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const result = await appendConversationExchange(
      projectId,
      session.user.id,
      conversationId,
      parsed.data,
    );
    if (!result) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ projectId: string; conversationId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId, conversationId } = await context.params;
    const body = (await req.json()) as {
      messageId?: string;
      isPinned?: boolean;
      isBookmarked?: boolean;
    };
    if (!body.messageId) {
      return NextResponse.json({ error: "messageId required" }, { status: 400 });
    }
    const updated = await toggleMessageFlag(
      projectId,
      session.user.id,
      conversationId,
      body.messageId,
      {
        ...(typeof body.isPinned === "boolean" ? { isPinned: body.isPinned } : {}),
        ...(typeof body.isBookmarked === "boolean"
          ? { isBookmarked: body.isBookmarked }
          : {}),
      },
    );
    if (!updated) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    return toErrorResponse(err);
  }
}
