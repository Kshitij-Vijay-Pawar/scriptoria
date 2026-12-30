import "server-only";
import { env } from "@/lib/env";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface StreamTextOptions {
  systemPrompt: string;
  userPrompt: string;
  history?: ChatTurn[];
  byokProvider?: "gemini" | "openai" | "openrouter" | "custom" | null;
  byokApiKey?: string | null;
  byokBaseUrl?: string | null;
  signal?: AbortSignal;
  model?: string;
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
];

async function* streamOpenAiCompatible(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  history?: ChatTurn[];
  userPrompt: string;
  signal?: AbortSignal;
}): AsyncGenerator<string, { model: string }, void> {
  const baseUrl = params.baseUrl.replace(/\/+$/, "");
  const messages = [
    { role: "system", content: params.systemPrompt },
    ...(params.history ?? []).map((m) => ({
      role: m.role,
      content: m.content,
    })),
    { role: "user", content: params.userPrompt },
  ];

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    signal: params.signal,
    body: JSON.stringify({
      model: params.model,
      stream: true,
      max_tokens: 8192,
      messages,
    }),
  });

  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `AI API error (${res.status}): ${text.slice(0, 200) || "Stream failed"}`,
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr || jsonStr === "[DONE]") continue;
      try {
        const parsed = JSON.parse(jsonStr) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const chunk = parsed.choices?.[0]?.delta?.content ?? "";
        if (chunk) yield chunk;
      } catch {
        // Ignore partial frames
      }
    }
  }

  return { model: params.model };
}

/**
 * Server-side streaming AI provider.
 * Prefers user's BYOK key (Gemini, OpenAI, OpenRouter, Custom),
 * then falls back to server GEMINI_API_KEY or NEON_AI_GATEWAY_TOKEN.
 */
export async function* streamGeminiText(
  options: StreamTextOptions,
): AsyncGenerator<string, { model: string }, void> {
  const model = options.model ?? DEFAULT_GEMINI_MODEL;

  // 1. User's OpenAI / OpenRouter / Custom BYOK key
  if (
    options.byokApiKey &&
    options.byokProvider &&
    options.byokProvider !== "gemini"
  ) {
    const baseUrl =
      options.byokBaseUrl ||
      (options.byokProvider === "openrouter"
        ? "https://openrouter.ai/api/v1"
        : "https://api.openai.com/v1");
    const chosenModel =
      options.byokProvider === "openrouter" ? "openai/gpt-4o-mini" : "gpt-4o-mini";

    return yield* streamOpenAiCompatible({
      baseUrl,
      apiKey: options.byokApiKey,
      model: chosenModel,
      systemPrompt: options.systemPrompt,
      history: options.history,
      userPrompt: options.userPrompt,
      signal: options.signal,
    });
  }

  // 2. User's Gemini BYOK key OR server GEMINI_API_KEY
  const geminiKey =
    (options.byokProvider === "gemini" ? options.byokApiKey : null) ||
    env.GEMINI_API_KEY;

  if (geminiKey) {
    const candidateModels = options.model
      ? [options.model]
      : GEMINI_FALLBACK_MODELS;

    const contents = [
      ...(options.history ?? []).map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      {
        role: "user",
        parts: [{ text: options.userPrompt }],
      },
    ];

    let res: Response | null = null;
    let activeModel = candidateModels[0] ?? DEFAULT_GEMINI_MODEL;
    let lastErrorText = "";
    let lastStatus = 500;

    for (const candidate of candidateModels) {
      activeModel = candidate;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        candidate,
      )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(geminiKey)}`;

      const attempt = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: options.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: options.systemPrompt }],
          },
          contents,
          generationConfig: {
            maxOutputTokens: 8192,
          },
        }),
      });

      if (attempt.ok && attempt.body) {
        res = attempt;
        break;
      }

      lastStatus = attempt.status;
      lastErrorText = await attempt.text().catch(() => "");

      // Retry next fallback model only on 404 (model unavailable/deprecated)
      if (attempt.status !== 404) {
        break;
      }
    }

    if (!res || !res.body) {
      throw new Error(
        `Gemini API error (${lastStatus}): ${lastErrorText.slice(0, 200) || "Stream failed"}`,
      );
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr || jsonStr === "[DONE]") continue;
        try {
          const parsed = JSON.parse(jsonStr) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          };
          const chunk =
            parsed.candidates?.[0]?.content?.parts
              ?.map((p) => p.text ?? "")
              .join("") ?? "";
          if (chunk) yield chunk;
        } catch {
          // Ignore malformed partial SSE frames
        }
      }
    }

    return { model: activeModel };
  }

  // 3. Server AI Gateway fallback
  if (env.NEON_AI_GATEWAY_TOKEN && env.NEON_AI_GATEWAY_BASE_URL) {
    return yield* streamOpenAiCompatible({
      baseUrl: env.NEON_AI_GATEWAY_BASE_URL,
      apiKey: env.NEON_AI_GATEWAY_TOKEN,
      model,
      systemPrompt: options.systemPrompt,
      history: options.history,
      userPrompt: options.userPrompt,
      signal: options.signal,
    });
  }

  throw new Error(
    "No working AI API key found. Add your API key in AI Settings (BYOK).",
  );
}
