import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { MemoryWorkspace } from "@/features/memory/components/memory-workspace";

async function MemoryContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <MemoryWorkspace projectId={projectId} />;
}

export default function MemoryPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <MemoryContent params={params} />
    </Suspense>
  );
}
