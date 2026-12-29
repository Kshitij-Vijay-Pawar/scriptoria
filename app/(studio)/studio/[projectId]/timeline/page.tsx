import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { TimelineTrack } from "@/features/timeline/components/timeline-track";

async function TimelineContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <TimelineTrack projectId={projectId} />;
}

export default function TimelinePage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <TimelineContent params={params} />
    </Suspense>
  );
}
