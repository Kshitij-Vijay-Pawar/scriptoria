import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { StoryboardStrip } from "@/features/storyboard/components/storyboard-strip";

async function StoryboardContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <StoryboardStrip projectId={projectId} />;
}

export default function StoryboardPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <StoryboardContent params={params} />
    </Suspense>
  );
}
