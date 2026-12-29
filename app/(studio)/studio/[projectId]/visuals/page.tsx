import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { VisualsWorkspace } from "@/features/visuals/components/visuals-workspace";

async function VisualsContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <VisualsWorkspace projectId={projectId} />;
}

export default function VisualsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <VisualsContent params={params} />
    </Suspense>
  );
}
