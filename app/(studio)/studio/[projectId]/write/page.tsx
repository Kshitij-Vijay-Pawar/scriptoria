import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { ScreenplayWorkspace } from "@/features/screenplay/components/screenplay-workspace";

async function WritePageContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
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
