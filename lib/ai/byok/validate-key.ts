import "server-only";

export type AiProviderKind =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "custom";

export interface KeyValidationResult {
  ok: boolean;
  message: string;
}

/**
 * Performs a real live validation call against the provider API to verify
 * the key is accepted and working before allowing it to be saved.
 */
export async function validateProviderApiKey(params: {
  provider: AiProviderKind;
  apiKey: string;
  baseUrl?: string | null;
}): Promise<KeyValidationResult> {
  const { provider, apiKey, baseUrl } = params;
  const trimmedKey = apiKey.trim();

  if (trimmedKey.length < 10) {
    return { ok: false, message: "API key is too short to be valid." };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    let url = "";
    const headers: Record<string, string> = {};

    if (provider === "gemini") {
      url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(trimmedKey)}`;
    } else if (provider === "openai") {
      url = "https://api.openai.com/v1/models";
      headers.Authorization = `Bearer ${trimmedKey}`;
    } else if (provider === "anthropic") {
      url = "https://api.anthropic.com/v1/models";
      headers["x-api-key"] = trimmedKey;
      headers["anthropic-version"] = "2023-06-01";
    } else if (provider === "openrouter") {
      url = "https://openrouter.ai/api/v1/models";
      headers.Authorization = `Bearer ${trimmedKey}`;
    } else {
      const cleanedBase = baseUrl?.trim().replace(/\/$/, "");
      if (!cleanedBase) {
        return {
          ok: false,
          message: "Base URL is required for custom OpenAI-compatible providers.",
        };
      }
      url = `${cleanedBase}/models`;
      headers.Authorization = `Bearer ${trimmedKey}`;
    }

    const res = await fetch(url, {
      method: "GET",
      headers,
      signal: controller.signal,
    });

    if (res.ok) {
      return {
        ok: true,
        message: `${provider.toUpperCase()} API key verified and working.`,
      };
    }

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      return {
        ok: false,
        message: `${provider.toUpperCase()} rejected this API key (${res.status}). Check that the key is valid and enabled.`,
      };
    }

    return {
      ok: false,
      message: `${provider.toUpperCase()} returned HTTP ${res.status}. Could not verify key.`,
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        ok: false,
        message: `Timed out while verifying ${provider.toUpperCase()} API key.`,
      };
    }
    return {
      ok: false,
      message: `Network error while verifying ${provider.toUpperCase()} API key.`,
    };
  } finally {
    clearTimeout(timeout);
  }
}
