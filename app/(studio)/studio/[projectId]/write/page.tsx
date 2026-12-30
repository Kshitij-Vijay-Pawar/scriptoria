import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireAuth, requireProjectRole } from "@/lib/auth/require-auth";
import { Skeleton } from "@/components/ui";
import { ScreenplayWorkspace } from "@/features/screenplay/components/screenplay-workspace";

async function WritePageContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  try {
    const { user } = await requireAuth();
    const { role } = await requireProjectRole(projectId, user.id, "commenter");
    if (role === "commenter") {
      redirect(`/studio/${projectId}/review`);
    }
  } catch (err) {
    // Re-throw Next.js redirects; let client workspace handle other auth/load errors
    if (err instanceof Error && err.message === "NEXT_REDIRECT") {
      throw err;
    }
    if (
      typeof err === "object" &&
      err !== null &&
      "digest" in err &&
      typeof (err as { digest?: unknown }).digest === "string" &&
      (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      throw err;
    }
  }
  return <ScreenplayWorkspace projectId={projectId} />;
}

export default function WritePage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-[600px] w-full" />
        </div>
      }
    >
      <WritePageContent params={params} />
    </Suspense>
  );
}
