import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  aiConversations,
  aiMessages,
  type AiConversation,
} from "@/lib/db/schema";
import { requireSceneAccess } from "@/lib/screenplay/scene.service";
import type { CopilotStreamRequest } from "@/lib/validators/ai";
import { buildStoryContext } from "../context/story-context.service";
import { retrieveRelevantMemories } from "../memory/memory-retrieval.service";
import { buildCopilotPrompts } from "../prompts/prompt-builder.service";
import { streamGeminiText } from "../providers/gemini.provider";

export async function listProjectConversations(
  projectId: string,
): Promise<AiConversation[]> {
  return db
    .select()
    .from(aiConversations)
    .where(eq(aiConversations.projectId, projectId))
    .orderBy(desc(aiConversations.updatedAt))
    .limit(25);
}

export async function createCopilotStream(params: {
  userId: string;
  input: CopilotStreamRequest;
  signal?: AbortSignal;
  approvedMemories?: string[];
}): Promise<{ conversationId: string; stream: ReadableStream<Uint8Array> }> {
  const { userId, input, signal, approvedMemories = [] } = params;
  const scene = await requireSceneAccess(input.sceneId, userId);

  let conversationId = input.conversationId;
  if (!conversationId) {
    const [conv] = await db
      .insert(aiConversations)
      .values({
        projectId: input.projectId,
        sceneId: scene.id,
        userId,
        title: `${input.actionType.replace(/_/g, " ")} — ${scene.heading}`.slice(
          0,
          120,
        ),
      })
      .returning();

    if (!conv) throw new Error("Failed to create AI conversation");
    conversationId = conv.id;
  }

  await db.insert(aiMessages).values({
    conversationId,
    role: "user",
    actionType: input.actionType,
    content: input.prompt || input.actionType,
  });

  const retrievedMemories =
    approvedMemories.length > 0
      ? approvedMemories
      : (
          await retrieveRelevantMemories({
            projectId: input.projectId,
            userId,
            queryText: `${scene.heading}\n${input.prompt}`,
          })
        ).map((m) => m.content);

  const context = await buildStoryContext(scene, retrievedMemories);
  const { systemPrompt, userPrompt } = buildCopilotPrompts({
    actionType: input.actionType,
    userPrompt: input.prompt,
    selectedText: input.selectedText,
    context,
  });

  const encoder = new TextEncoder();
  const activeConversationId = conversationId;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let fullText = "";
      let usedModel = "gemini-2.5-flash";

      try {
        const generator = streamGeminiText({
          systemPrompt,
          userPrompt,
          signal,
        });

        while (true) {
          const next = await generator.next();
          if (next.done) {
            usedModel = next.value.model;
            break;
          }
          fullText += next.value;
          controller.enqueue(encoder.encode(next.value));
        }

        if (fullText.trim()) {
          await db.insert(aiMessages).values({
            conversationId: activeConversationId,
            role: "assistant",
            actionType: input.actionType,
            content: fullText,
            tokenUsage: { model: usedModel },
          });
        }
        controller.close();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "AI generation failed";
        controller.enqueue(encoder.encode(`\n[ERROR]: ${message}`));
        controller.close();
      }
    },
  });

  return { conversationId: activeConversationId, stream };
}
