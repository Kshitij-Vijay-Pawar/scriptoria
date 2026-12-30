import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOptionalUserId } from "@/lib/auth/require-auth";
import { getLaunchBySlug } from "@/lib/social/launch.service";
import { ScriptReaderView } from "@/features/social/components/script-reader-view";
import { Skeleton } from "@/components/ui";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getLaunchBySlug(slug, null);
  if (!data) {
    return { title: "Script Not Found" };
  }
  const { launch, authorName } = data;
  const description =
    launch.logline ||
    `Read "${launch.title}" by ${authorName} on Scriptoria.`;

  return {
    title: `${launch.title} by ${authorName}`,
    description,
    openGraph: {
      type: "article",
      title: `${launch.title} — Scriptoria`,
      description,
      images: ["/opengraph-image"],
    },
    twitter: {
      card: "summary_large_image",
      title: `${launch.title} — Scriptoria`,
      description,
      images: ["/opengraph-image"],
    },
  };
}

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
