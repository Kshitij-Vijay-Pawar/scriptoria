import "server-only";
import { env } from "@/lib/env";

export interface StreamTextOptions {
  systemPrompt: string;
  userPrompt: string;
  signal?: AbortSignal;
  model?: string;
}

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

/**
 * Server-side Gemini streaming provider.
 * Supports direct GEMINI_API_KEY (Google AI Studio REST SSE) or
 * NEON_AI_GATEWAY_TOKEN (OpenAI-compatible SSE).
 */
export async function* streamGeminiText(
  options: StreamTextOptions,
): AsyncGenerator<string, { model: string }, void> {
  const model = options.model ?? DEFAULT_GEMINI_MODEL;

  if (env.GEMINI_API_KEY) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(
      env.GEMINI_API_KEY,
    )}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: options.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: options.systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: options.userPrompt }],
          },
        ],
      }),
    });

    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => "");
      throw new Error(
        `Gemini API error (${res.status}): ${text.slice(0, 200) || "Stream failed"}`,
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

    return { model };
  }

  if (env.NEON_AI_GATEWAY_TOKEN && env.NEON_AI_GATEWAY_BASE_URL) {
    const baseUrl = env.NEON_AI_GATEWAY_BASE_URL.replace(/\/+$/, "");
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.NEON_AI_GATEWAY_TOKEN}`,
      },
      signal: options.signal,
      body: JSON.stringify({
        model,
        stream: true,
        messages: [
          { role: "system", content: options.systemPrompt },
          { role: "user", content: options.userPrompt },
        ],
      }),
    });

    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => "");
      throw new Error(
        `AI Gateway error (${res.status}): ${text.slice(0, 200) || "Stream failed"}`,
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

    return { model };
  }

  throw new Error(
    "AI provider is not configured. Set GEMINI_API_KEY or NEON_AI_GATEWAY_TOKEN in server environment.",
  );
}
