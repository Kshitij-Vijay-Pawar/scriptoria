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
import {
  formatCopilotMemoryAppliedMarker,
  formatCopilotStepMarker,
  parseCopilotMessage,
} from "../copilot-actions";
import {
  buildStoryContext,
  type ApprovedMemoryRecord,
} from "../context/story-context.service";
import { pruneExpiredConversations } from "../conversations/conversation.service";
import { applyCopilotMemoryUpdates } from "../memory/memory-extraction.service";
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
      .slice(-12)
      .map((m) => ({
        role: m.role,
        content: m.content
          .replace(/<!--copilot-(?:step|memory-applied):[\s\S]*?-->\r?\n?/g, "")
          .trim(),
      }));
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

  const encoder = new TextEncoder();
  const activeConversationId = conversationId;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let fullText = "";
      let usedModel = "gemini-3.5-flash-lite";

      const emit = (chunk: string) => {
        fullText += chunk;
        controller.enqueue(encoder.encode(chunk));
      };

      const emitStep = (
        id: string,
        label: string,
        status: "pending" | "in_progress" | "done" | "error",
        detail?: string,
      ) => {
        emit(formatCopilotStepMarker({ id, label, status, detail }));
      };

      try {
        // Step 1: Read Project Memory
        emitStep("read_memory", "Reading project memory", "in_progress");
        let retrievedRecords: ApprovedMemoryRecord[] = [];
        let retrievedContents: string[] = approvedMemories;

        if (approvedMemories.length === 0) {
          const rows = await retrieveRelevantMemories({
            projectId: input.projectId,
            userId,
            queryText: `${scene.heading}\n${input.prompt}`,
          });
          retrievedRecords = rows.map((m) => ({
            id: m.id,
            memoryType: m.memoryType,
            content: m.content,
          }));
          retrievedContents = rows.map((m) => m.content);
        }

        emitStep(
          "read_memory",
          "Read project memory",
          "done",
          retrievedContents.length === 0
            ? "No saved memory entries yet"
            : `${retrievedContents.length} ${retrievedContents.length === 1 ? "fact" : "facts"} loaded`,
        );

        // Step 2: Read Screenplay (Acts, Sequences, Scenes) & Story Bible (Characters, Locations, Timeline)
        emitStep(
          "read_script",
          "Reading screenplay, characters, locations & timeline",
          "in_progress",
        );
        const [context, byok] = await Promise.all([
          buildStoryContext(
            scene,
            retrievedContents,
            retrievedRecords,
            input.projectId,
          ),
          resolveUserByokKey(userId),
        ]);

        const actCount = context.fullScript?.acts.length ?? 0;
        const sceneCount =
          context.fullScript?.acts.reduce(
            (sum, act) =>
              sum +
              act.sequences.reduce((sSum, seq) => sSum + seq.scenes.length, 0),
            0,
          ) ?? 1;
        const charCount = context.projectCharacters?.length ?? 0;
        const locCount = context.projectLocations?.length ?? 0;
        const timelineCount = context.projectTimelineEvents?.length ?? 0;

        emitStep(
          "read_script",
          "Read screenplay & story bible",
          "done",
          `${actCount} ${actCount === 1 ? "act" : "acts"}, ${sceneCount} ${sceneCount === 1 ? "scene" : "scenes"} · ${charCount} chars, ${locCount} locs, ${timelineCount} events`,
        );

        // Step 3: Understand prompt & plan tasks
        emitStep("plan", "Understanding prompt & planning tasks", "in_progress");

        const { systemPrompt, userPrompt } = buildCopilotPrompts({
          actionType: input.actionType,
          userPrompt: input.prompt,
          selectedText: input.selectedText,
          context,
        });

        const generator = streamGeminiText({
          systemPrompt,
          userPrompt,
          history,
          byokProvider: byok.provider,
          byokApiKey: byok.apiKey,
          byokBaseUrl: byok.baseUrl,
          signal,
        });

        let markedPlanStarted = false;
        while (true) {
          const next = await generator.next();
          if (next.done) {
            usedModel = next.value.model;
            break;
          }
          if (!markedPlanStarted && next.value.trim().length > 0) {
            markedPlanStarted = true;
            emitStep("plan", "Analyzed prompt & context", "done");
          }
          emit(next.value);
        }

        if (!markedPlanStarted) {
          emitStep("plan", "Analyzed prompt & context", "done");
        }

        // Step 4: Automatically apply any Project Memory updates emitted by Copilot
        const parsedFinal = parseCopilotMessage(fullText);
        if (parsedFinal.memoryOps.length > 0) {
          emitStep("update_memory", "Updating project memory", "in_progress");
          try {
            const memorySummary = await applyCopilotMemoryUpdates({
              projectId: input.projectId,
              userId,
              operations: parsedFinal.memoryOps,
              sourceSceneId: scene.id,
            });

            const totalChanged =
              memorySummary.added + memorySummary.updated + memorySummary.deleted;

            if (totalChanged > 0) {
              const parts: string[] = [];
              if (memorySummary.added > 0) parts.push(`${memorySummary.added} added`);
              if (memorySummary.updated > 0) parts.push(`${memorySummary.updated} updated`);
              if (memorySummary.deleted > 0) parts.push(`${memorySummary.deleted} removed`);

              emit(formatCopilotMemoryAppliedMarker(memorySummary));
              emitStep(
                "update_memory",
                "Updated project memory",
                "done",
                parts.join(", "),
              );
            } else {
              emitStep(
                "update_memory",
                "Checked project memory",
                "done",
                "No memory changes needed",
              );
            }
          } catch {
            emitStep(
              "update_memory",
              "Project memory update failed",
              "error",
            );
          }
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
