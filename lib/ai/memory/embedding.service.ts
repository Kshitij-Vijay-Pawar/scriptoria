import "server-only";
import { env } from "@/lib/env";

const EMBEDDING_MODEL = "text-embedding-004";

/**
 * Generates a 768-dimensional embedding via Gemini Embeddings API.
 * Returns null gracefully if GEMINI_API_KEY is not configured.
 */
export async function generateEmbedding(
  text: string,
): Promise<number[] | null> {
  const cleaned = text.trim();
  if (!cleaned || !env.GEMINI_API_KEY) {
    return null;
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDING_MODEL}:embedContent?key=${encodeURIComponent(
      env.GEMINI_API_KEY,
    )}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `models/${EMBEDDING_MODEL}`,
        content: {
          parts: [{ text: cleaned.slice(0, 8000) }],
        },
      }),
    });

    if (!res.ok) return null;

    const data = (await res.json()) as {
      embedding?: { values?: number[] };
    };
    const values = data.embedding?.values;
    if (!Array.isArray(values) || values.length !== 768) {
      return null;
    }
    return values;
  } catch {
    return null;
  }
}
