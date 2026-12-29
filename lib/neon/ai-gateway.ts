import "server-only";

export function getAiGatewayConfig() {
  const baseUrl = process.env.NEON_AI_GATEWAY_BASE_URL;
  const token = process.env.NEON_AI_GATEWAY_TOKEN;
  if (!baseUrl || !token) {
    throw new Error(
      "Missing NEON_AI_GATEWAY_BASE_URL or NEON_AI_GATEWAY_TOKEN environment variables",
    );
  }
  return { baseUrl: baseUrl.replace(/\/+$/, ""), token };
}

export async function checkAiGateway(): Promise<{
  status: number;
  ok: boolean;
  modelCount?: number;
  note?: string;
}> {
  const { baseUrl, token } = getAiGatewayConfig();
  const res = await fetch(`${baseUrl}/models`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  const data = await res.json().catch(() => null);
  const modelCount = Array.isArray(data?.data) ? data.data.length : undefined;

  return {
    status: res.status,
    ok: res.ok,
    modelCount,
    note:
      res.ok && modelCount === 0
        ? "Connected to Neon AI Gateway; 0 models available until AI Gateway credits are added."
        : undefined,
  };
}
