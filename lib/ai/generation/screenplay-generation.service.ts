import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  aiConversations,
  aiMessages,
  type AiConversation,
} from "@/lib/db/schema";
import { requireSceneAccess } from "@/lib/screenplay/scene.service";
import type { CopilotStreamRequest } from "@/lib/validators/ai";
import { getDecryptedActiveKey } from "../byok/key-vault.service";
import { buildStoryContext } from "../context/story-context.service";
import { pruneExpiredConversations } from "../conversations/conversation.service";
import { retrieveRelevantMemories } from "../memory/memory-retrieval.service";
import { buildCopilotPrompts } from "../prompts/prompt-builder.service";
import { streamGeminiText, type ChatTurn } from "../providers/gemini.provider";

export async function listProjectConversations(
  projectId: string,
): Promise<AiConversation[]> {
  await pruneExpiredConversations(projectId);
  return db
    .select()
    .from(aiConversations)
    .where(eq(aiConversations.projectId, projectId))
    .orderBy(desc(aiConversations.updatedAt))
    .limit(25);
}

async function resolveUserByokKey(userId: string): Promise<{
  provider: "gemini" | "openai" | "openrouter" | "custom" | null;
  apiKey: string | null;
  baseUrl: string | null;
}> {
  for (const provider of ["gemini", "openai", "openrouter", "custom"] as const) {
    const key = await getDecryptedActiveKey(userId, provider);
    if (key) {
      return {
        provider,
        apiKey: key.apiKey,
        baseUrl: key.baseUrl,
      };
    }
  }
  return { provider: null, apiKey: null, baseUrl: null };
}

export async function createCopilotStream(params: {
  userId: string;
  input: CopilotStreamRequest;
  signal?: AbortSignal;
  approvedMemories?: string[];
}): Promise<{ conversationId: string; stream: ReadableStream<Uint8Array> }> {
  const { userId, input, signal, approvedMemories = [] } = params;
  const scene = await requireSceneAccess(input.sceneId, userId);

  // Enforce 15-day retention policy automatically
  await pruneExpiredConversations(input.projectId).catch(() => {});

  let conversationId = input.conversationId;
  let history: ChatTurn[] = [];

  if (!conversationId) {
    const cleanTitle = (input.prompt || scene.heading || "New Chat")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 80);

    const [conv] = await db
      .insert(aiConversations)
      .values({
        projectId: input.projectId,
        sceneId: scene.id,
        userId,
        title: cleanTitle,
      })
      .returning();

    if (!conv) throw new Error("Failed to create AI conversation");
    conversationId = conv.id;
  } else {
    const prior = await db
      .select({ role: aiMessages.role, content: aiMessages.content })
      .from(aiMessages)
      .where(eq(aiMessages.conversationId, conversationId))
      .orderBy(asc(aiMessages.createdAt));

    history = prior
      .filter((m): m is { role: "user" | "assistant"; content: string } =>
        m.role === "user" || m.role === "assistant",
      )
      .slice(-12);
  }

  await db.insert(aiMessages).values({
    conversationId,
    role: "user",
    actionType: input.actionType,
    content: input.prompt || input.actionType,
  });

  await db
    .update(aiConversations)
    .set({ updatedAt: new Date() })
    .where(eq(aiConversations.id, conversationId));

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

  const [context, byok] = await Promise.all([
    buildStoryContext(scene, retrievedMemories),
    resolveUserByokKey(userId),
  ]);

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
      let usedModel = "gemini-3.5-flash-lite";

      try {
        const generator = streamGeminiText({
          systemPrompt,
          userPrompt,
          history,
          byokProvider: byok.provider,
          byokApiKey: byok.apiKey,
          byokBaseUrl: byok.baseUrl,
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
          await db
            .update(aiConversations)
            .set({ updatedAt: new Date() })
            .where(eq(aiConversations.id, activeConversationId));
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
