import "server-only";
import { getRedisClient } from "./client";

export interface RateLimitOptions {
  key: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

const memoryWindows = new Map<string, number[]>();

function checkInMemoryRateLimit(options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const windowMs = options.windowSeconds * 1000;
  const cutoff = now - windowMs;
  const existing = (memoryWindows.get(options.key) ?? []).filter(
    (ts) => ts > cutoff,
  );

  if (existing.length >= options.limit) {
    const oldest = existing[0] ?? now;
    memoryWindows.set(options.key, existing);
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + windowMs,
    };
  }

  existing.push(now);
  memoryWindows.set(options.key, existing);

  return {
    allowed: true,
    remaining: Math.max(0, options.limit - existing.length),
    resetAt: now + windowMs,
  };
}

/**
 * Sliding-window rate limiter backed by Redis when configured,
 * with a graceful in-memory fallback for local development.
 */
export async function checkRateLimit(
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const redis = getRedisClient();
  if (!redis) {
    return checkInMemoryRateLimit(options);
  }

  const now = Date.now();
  const windowMs = options.windowSeconds * 1000;
  const cutoff = now - windowMs;
  const redisKey = `ratelimit:${options.key}`;
  const member = `${now}-${Math.random().toString(36).slice(2, 10)}`;

  try {
    const pipeline = redis.multi();
    pipeline.zremrangebyscore(redisKey, 0, cutoff);
    pipeline.zadd(redisKey, now, member);
    pipeline.zcard(redisKey);
    pipeline.pexpire(redisKey, windowMs);

    const results = await pipeline.exec();
    const count = Number(results?.[2]?.[1] ?? 0);

    if (count > options.limit) {
      await redis.zrem(redisKey, member);
      return {
        allowed: false,
        remaining: 0,
        resetAt: now + windowMs,
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, options.limit - count),
      resetAt: now + windowMs,
    };
  } catch {
    return checkInMemoryRateLimit(options);
  }
}
