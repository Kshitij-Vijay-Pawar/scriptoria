import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { checkRateLimit } from "@/lib/redis/rate-limit";

const handlers = auth.handler();

type AuthRouteContext = {
  params: Promise<{ path: string[] }>;
};

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "unknown";
}

function withRateLimit(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  limit: number,
  windowSeconds: number,
) {
  return async (request: Request, context: AuthRouteContext) => {
    const ip = getClientIp(request);
    const rate = await checkRateLimit({
      key: `auth:${method}:${ip}`,
      limit,
      windowSeconds,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many authentication requests. Please try again shortly." },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000)),
            ),
          },
        },
      );
    }

    return handlers[method](request, context);
  };
}

export const GET = withRateLimit("GET", 120, 60);
export const POST = withRateLimit("POST", 30, 60);
export const PUT = withRateLimit("PUT", 30, 60);
export const PATCH = withRateLimit("PATCH", 30, 60);
export const DELETE = withRateLimit("DELETE", 30, 60);
