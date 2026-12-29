import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/neon/db";
import { SAMPLE_SHORT_FILM } from "@/lib/screenplay/types";

const saveSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(200),
  author: z.string().max(120),
  logline: z.string().max(1000),
  content: z.record(z.string(), z.unknown()),
  expectedVersion: z.number().int().min(1),
});

async function ensureTable() {
  const sql = getDb();
  await sql`
    CREATE TABLE IF NOT EXISTS screenplay_scripts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT NOT NULL DEFAULT '',
      logline TEXT NOT NULL DEFAULT '',
      content JSONB NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

export async function GET(request: Request) {
  try {
    await ensureTable();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id") || "default-short-film";
    const sql = getDb();

    const rows = await sql`
      SELECT id, title, author, logline, content, version, updated_at
      FROM screenplay_scripts
      WHERE id = ${id}
      LIMIT 1
    `;

    if (rows.length === 0) {
      const inserted = await sql`
        INSERT INTO screenplay_scripts (id, title, author, logline, content, version)
        VALUES (
          ${id},
          'THE LAST PROJECTIONIST',
          'Written by You',
          'On the final night before a historic cinema is demolished, an aging projectionist screens one last reel for an unexpected audience of one.',
          ${JSON.stringify(SAMPLE_SHORT_FILM)}::jsonb,
          1
        )
        RETURNING id, title, author, logline, content, version, updated_at
      `;
      return NextResponse.json(inserted[0]);
    }

    return NextResponse.json(rows[0]);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load script" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureTable();
    const body = await request.json();
    const parsed = saveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid screenplay payload", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { id, title, author, logline, content, expectedVersion } = parsed.data;
    const sql = getDb();

    // Optimistic locking: only update if version matches
    const updated = await sql`
      UPDATE screenplay_scripts
      SET
        title = ${title},
        author = ${author},
        logline = ${logline},
        content = ${JSON.stringify(content)}::jsonb,
        version = version + 1,
        updated_at = NOW()
      WHERE id = ${id} AND version = ${expectedVersion}
      RETURNING id, title, author, logline, version, updated_at
    `;

    if (updated.length === 0) {
      const latest = await sql`
        SELECT id, title, author, logline, content, version, updated_at
        FROM screenplay_scripts
        WHERE id = ${id}
        LIMIT 1
      `;
      return NextResponse.json(
        { error: "Version conflict", latest: latest[0] ?? null },
        { status: 409 },
      );
    }

    return NextResponse.json(updated[0]);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save script" },
      { status: 500 },
    );
  }
}
