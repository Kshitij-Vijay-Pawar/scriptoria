import { NextResponse } from "next/server";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import {
  projectBackupSchema,
  restoreProjectBackup,
} from "@/lib/backup/project-backup.service";
import { checkRateLimit } from "@/lib/redis/rate-limit";

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth();

    const rate = await checkRateLimit({
      key: `backup:restore:${user.id}`,
      limit: 5,
      windowSeconds: 60,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Restore rate limit reached. Try again shortly." },
        { status: 429 },
      );
    }

    const body: unknown = await request.json();
    const parsed = projectBackupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid backup archive", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const restored = await restoreProjectBackup(user.id, parsed.data);
    return NextResponse.json({ project: restored }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to restore project backup" },
      { status: 500 },
    );
  }
}
