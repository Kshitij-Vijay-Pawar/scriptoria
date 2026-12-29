import "server-only";

export function getRealtimeConfig() {
  const url = process.env.NEON_REALTIME_URL;
  const secret = process.env.NEON_REALTIME_SECRET;
  if (!url || !secret) {
    throw new Error(
      "Missing NEON_REALTIME_URL or NEON_REALTIME_SECRET environment variables",
    );
  }
  return { url, secret };
}

export async function checkRealtime(): Promise<{
  configured: boolean;
  url: string;
  reachable: boolean;
  status?: number;
}> {
  const { url } = getRealtimeConfig();
  const httpUrl = url.replace(/^wss:\/\//, "https://").replace(/^ws:\/\//, "http://");
  try {
    const res = await fetch(httpUrl, { method: "GET", cache: "no-store" });
    return {
      configured: true,
      url,
      reachable: res.status > 0,
      status: res.status,
    };
  } catch {
    return {
      configured: true,
      url,
      reachable: false,
    };
  }
}
