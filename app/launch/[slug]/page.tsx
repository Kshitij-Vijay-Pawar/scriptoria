import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getOptionalUserId } from "@/lib/auth/require-auth";
import { getLaunchBySlug } from "@/lib/social/launch.service";
import { ScriptReaderView } from "@/features/social/components/script-reader-view";
import { Skeleton } from "@/components/ui";

async function LaunchReader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const viewerId = await getOptionalUserId();
  const data = await getLaunchBySlug(slug, viewerId);
  if (!data) notFound();

  const {
    launch,
    authorId,
    authorName,
    authorHandle,
    authorFollowersCount,
    stats,
  } = data;

  return (
    <ScriptReaderView
      slug={launch.slug}
      title={launch.title}
      logline={launch.logline}
      genre={launch.genre}
      licenseType={launch.licenseType}
      publishedAt={String(launch.publishedAt)}
      snapshot={launch.publishedSnapshotJson}
      authorId={authorId}
      authorName={authorName}
      authorHandle={authorHandle}
      authorFollowersCount={authorFollowersCount}
      initialStats={stats}
    />
  );
}

export default function LaunchPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto mt-12 h-96 max-w-4xl" />}>
      <LaunchReader params={params} />
    </Suspense>
  );
}
