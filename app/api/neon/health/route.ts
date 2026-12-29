import { NextResponse } from "next/server";
import { getDb } from "@/lib/neon/db";
import { testObjectStorageRoundTrip } from "@/lib/neon/storage";
import { invokeNeonFunction } from "@/lib/neon/functions";
import { checkAiGateway } from "@/lib/neon/ai-gateway";
import { checkRealtime } from "@/lib/neon/realtime";

export async function GET() {
  const results: Record<string, unknown> = {};

  // 1. Postgres
  try {
    const sql = getDb();
    const rows = await sql`SELECT current_database() AS db, current_user AS usr, now() AS server_time`;
    results.postgres = { ok: true, ...rows[0] };
  } catch (err) {
    results.postgres = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  // 2. Neon Auth (JWKS check; session endpoint is tested at /api/auth/get-session)
  try {
    const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
    if (!jwksUrl) throw new Error("Missing NEON_AUTH_JWKS_URL");
    const res = await fetch(jwksUrl, { cache: "no-store" });
    const data = await res.json();
    results.auth = {
      ok: res.ok && Array.isArray(data?.keys),
      status: res.status,
      keyCount: Array.isArray(data?.keys) ? data.keys.length : 0,
    };
  } catch (err) {
    results.auth = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  // 3. Object Storage (Put -> Get -> Delete round trip)
  try {
    const storage = await testObjectStorageRoundTrip();
    results.objectStorage = { ok: storage.matched, ...storage };
  } catch (err) {
    results.objectStorage = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  // 4. Neon Functions
  try {
    const fn = await invokeNeonFunction("hello");
    results.functions = { ok: fn.status === 200, ...fn };
  } catch (err) {
    results.functions = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  // 5. AI Gateway
  try {
    const gw = await checkAiGateway();
    results.aiGateway = gw;
  } catch (err) {
    results.aiGateway = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  // 6. Realtime
  try {
    const rt = await checkRealtime();
    results.realtime = { ok: rt.configured && rt.reachable, ...rt };
  } catch (err) {
    results.realtime = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  return NextResponse.json(results);
}
