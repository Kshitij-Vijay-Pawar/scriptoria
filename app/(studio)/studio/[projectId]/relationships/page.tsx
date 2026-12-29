import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { RelationshipMatrix } from "@/features/relationships/components/relationship-matrix";

async function RelationshipsContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <RelationshipMatrix projectId={projectId} />;
}

export default function RelationshipsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <RelationshipsContent params={params} />
    </Suspense>
  );
}
