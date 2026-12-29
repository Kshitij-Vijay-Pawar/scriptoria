import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { LocationsWorkspace } from "@/features/locations/components/locations-workspace";

async function LocationsContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <LocationsWorkspace projectId={projectId} />;
}

export default function LocationsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <LocationsContent params={params} />
    </Suspense>
  );
}
