import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { CastBoard } from "@/features/characters/components/cast-board";

async function CharactersContent({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <CastBoard projectId={projectId} />;
}

export default function CharactersPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <CharactersContent params={params} />
    </Suspense>
  );
}
