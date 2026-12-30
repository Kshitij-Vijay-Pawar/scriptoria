import { NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { scenes, scripts } from "@/lib/db/schema";
import { getProjectContinuityReport } from "@/lib/story/continuity-dashboard.service";
import { getDecryptedActiveKey } from "@/lib/ai/byok/key-vault.service";

export interface AiLoopholeItem {
  id: string;
  title: string;
  severity: "high" | "medium" | "low" | "proposal";
  category: string;
  description: string;
  suggestion: string;
  sceneHeading?: string;
}

interface TiptapNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
}

function extractNodeText(node: TiptapNode): string {
  if (node.type === "entityMention") {
    return typeof node.attrs?.label === "string" ? node.attrs.label : "";
  }
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(extractNodeText).join("");
}

function extractJsonArray(raw: string): AiLoopholeItem[] {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return [];

  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object"),
      )
      .slice(0, 12)
      .map((item, idx) => ({
        id: `ai-loophole-${idx + 1}`,
        title: String(item.title || "Story Loophole").slice(0, 160),
        severity: (item.severity === "high" ||
        item.severity === "medium" ||
        item.severity === "low" ||
        item.severity === "proposal"
          ? item.severity
          : item.category === "story_proposal"
            ? "proposal"
            : "medium") as "high" | "medium" | "low" | "proposal",
        category: String(item.category || "plot_loophole").slice(0, 48),
        description: String(item.description || "").slice(0, 800),
        suggestion: String(item.suggestion || "").slice(0, 800),
        sceneHeading:
          typeof item.sceneHeading === "string" && item.sceneHeading.trim()
            ? item.sceneHeading.trim().slice(0, 160)
            : undefined,
      }))
      .filter((item) => item.description.length > 0);
  } catch {
    return [];
  }
}

async function runAiLoopholeScan(
  userId: string,
  projectTitle: string,
  scriptExcerpt: string,
): Promise<{ loopholes: AiLoopholeItem[]; aiPowered: boolean; aiNote?: string }> {
  if (!scriptExcerpt.trim()) {
    return {
      loopholes: [],
      aiPowered: false,
      aiNote: "Write at least one scene before running AI loophole analysis.",
    };
  }

  const prompt = `You are a senior Hollywood script doctor and continuity supervisor.
Analyze the following screenplay ("${projectTitle}") for:
1. Plot loopholes, continuity errors, character motivation gaps, timeline contradictions, and pacing weaknesses (categorized as "high", "medium", or "low" severity).
2. Creative story improvement proposals — concrete ideas to elevate emotional stakes, character arcs, twists, or cinematic impact (categorized with severity "proposal").

Return ONLY a valid JSON array (no markdown fences, no extra text) of up to 12 items (include at least 2–3 items with severity "proposal"), each shaped as:
{
  "title": "Short issue or proposal title",
  "severity": "high" | "medium" | "low" | "proposal",
  "category": "plot_loophole" | "character_motivation" | "timeline_gap" | "dialogue_inconsistency" | "pacing_gap" | "story_proposal",
  "description": "Clear explanation of the loophole or opportunity.",
  "suggestion": "Concrete, actionable fix or story improvement proposal for the writer.",
  "sceneHeading": "Relevant scene heading if applicable"
}

SCREENPLAY:
${scriptExcerpt}`;

  // 1. Try user's Gemini BYOK key (or server GEMINI_API_KEY fallback)
  const geminiKey =
    (await getDecryptedActiveKey(userId, "gemini"))?.apiKey ??
    process.env.GEMINI_API_KEY ??
    null;

  if (geminiKey) {
    for (const geminiModel of [
      "gemini-3.5-flash-lite",
      "gemini-2.5-flash-lite",
      "gemini-2.5-flash",
    ]) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.3 },
            }),
          },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          };
          const text =
            data.candidates?.[0]?.content?.parts
              ?.map((p) => p.text ?? "")
              .join("") ?? "";
          return {
            loopholes: extractJsonArray(text),
            aiPowered: true,
          };
        }
        if (res.status !== 404) break;
      } catch {
        break;
      }
    }
  }

  // 2. Try OpenAI / OpenRouter / Custom OpenAI-compatible BYOK key
  for (const provider of ["openai", "openrouter", "custom"] as const) {
    const keyInfo = await getDecryptedActiveKey(userId, provider);
    if (!keyInfo) continue;
    const endpoint =
      keyInfo.baseUrl?.replace(/\/$/, "") ||
      (provider === "openrouter"
        ? "https://openrouter.ai/api/v1"
        : "https://api.openai.com/v1");
    const model =
      provider === "openrouter" ? "openai/gpt-4o-mini" : "gpt-4o-mini";

    try {
      const res = await fetch(`${endpoint}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${keyInfo.apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content ?? "";
        return {
          loopholes: extractJsonArray(text),
          aiPowered: true,
        };
      }
    } catch {
      // try next provider
    }
  }

  return {
    loopholes: [],
    aiPowered: false,
    aiNote:
      "Connect a Gemini or OpenAI API key in AI Settings to enable deep AI loophole detection and fix suggestions.",
  };
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const result = await getProjectContinuityReport(projectId, session.user.id);
    if (!result) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(
  _req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const result = await getProjectContinuityReport(projectId, session.user.id);
    if (!result) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const projectScripts = await db
      .select({ id: scripts.id })
      .from(scripts)
      .where(eq(scripts.projectId, projectId));
    const scriptIds = projectScripts.map((s) => s.id);
    const projectScenes =
      scriptIds.length > 0
        ? await db
            .select()
            .from(scenes)
            .where(inArray(scenes.scriptId, scriptIds))
            .orderBy(asc(scenes.orderIndex))
        : [];

    const scriptText = projectScenes
      .map((sc) => {
        const doc = sc.screenplayBlocks as unknown as TiptapNode;
        const lines = (Array.isArray(doc?.content) ? doc.content : [])
          .filter((b) => b.type !== "note")
          .map((b) => extractNodeText(b).trim())
          .filter(Boolean)
          .join("\n");
        return `### ${sc.heading}\n${lines}`;
      })
      .join("\n\n")
      .slice(0, 12000);

    const aiResult = await runAiLoopholeScan(
      session.user.id,
      result.projectTitle,
      scriptText,
    );

    return NextResponse.json({
      ...result,
      aiLoopholes: aiResult.loopholes,
      aiPowered: aiResult.aiPowered,
      aiNote: aiResult.aiNote,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
