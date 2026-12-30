import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Globe } from "lucide-react";
import { getOptionalUserId } from "@/lib/auth/require-auth";
import { getPublicWriterProfile } from "@/lib/social/launch.service";
import { FollowWriterButton } from "@/features/social/components/follow-writer-button";
import { WriterProfileTabs } from "@/features/social/components/writer-profile-tabs";
import { Skeleton } from "@/components/ui";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle: rawHandle } = await params;
  const decoded = decodeURIComponent(rawHandle);
  if (!decoded.startsWith("@")) {
    return { title: "Writer Profile" };
  }
  const data = await getPublicWriterProfile(decoded.slice(1), null);
  if (!data) {
    return { title: "Writer Not Found" };
  }
  const { writer, launches } = data;
  const description =
    writer.bio ||
    `${writer.displayName} (@${writer.handle}) on Scriptoria — ${launches.length} published script${launches.length === 1 ? "" : "s"}.`;

  return {
    title: `${writer.displayName} (@${writer.handle})`,
    description,
    openGraph: {
      type: "profile",
      title: `${writer.displayName} (@${writer.handle}) — Scriptoria`,
      description,
      images: ["/opengraph-image"],
    },
    twitter: {
      card: "summary_large_image",
      title: `${writer.displayName} (@${writer.handle}) — Scriptoria`,
      description,
      images: ["/opengraph-image"],
    },
  };
}

async function WriterProfileContent({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle: rawHandle } = await params;
  const decoded = decodeURIComponent(rawHandle);
  if (!decoded.startsWith("@")) {
    notFound();
  }
  const handle = decoded.slice(1);
  const viewerId = await getOptionalUserId();
  const data = await getPublicWriterProfile(handle, viewerId);
  if (!data) notFound();

  const {
    writer,
    launches,
    followersCount,
    followingCount,
    followersList,
    followingList,
    totalViews,
    viewerFollowing,
    isSelf,
  } = data;

  return (
    <div className="min-h-screen bg-canvas px-6 py-10 text-ink-primary">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6">
          <Link
            href="/feed"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Reader Feed</span>
          </Link>
        </div>

        <header className="rounded-xl border border-border-subtle bg-elevated p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              {writer.avatarUrl ? (
                <img
                  src={writer.avatarUrl}
                  alt={writer.displayName}
                  className="h-16 w-16 rounded-full border border-border-subtle object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface font-serif text-xl font-semibold text-ink-primary">
                  {writer.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}

              <div>
                <h1 className="font-serif text-3xl text-ink-primary">
                  {writer.displayName}
                </h1>
                <p className="mt-0.5 font-mono text-xs text-ink-muted">
                  @{writer.handle}
                </p>
                {writer.bio ? (
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary">
                    {writer.bio}
                  </p>
                ) : null}
                {writer.websiteUrl ? (
                  <a
                    href={writer.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs text-accent-ink hover:underline"
                  >
                    <Globe className="h-3 w-3" />
                    <span>{writer.websiteUrl}</span>
                  </a>
                ) : null}
              </div>
            </div>

            {writer.handle && !isSelf ? (
              <FollowWriterButton
                handle={writer.handle}
                initialFollowing={viewerFollowing}
                initialFollowersCount={followersCount}
                size="md"
              />
            ) : null}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-border-subtle pt-4 sm:grid-cols-4">
            <div>
              <p className="font-mono text-lg font-semibold text-ink-primary">
                {followersCount}
              </p>
              <p className="text-xs text-ink-muted">Followers</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-ink-primary">
                {followingCount}
              </p>
              <p className="text-xs text-ink-muted">Following</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-ink-primary">
                {launches.length}
              </p>
              <p className="text-xs text-ink-muted">Published Scripts</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-ink-primary">
                {totalViews}
              </p>
              <p className="text-xs text-ink-muted">Total Views</p>
            </div>
          </div>
        </header>

        <WriterProfileTabs
          currentViewerId={viewerId}
          launches={launches}
          followers={followersList}
          following={followingList}
        />
      </div>
    </div>
  );
}

export default function WriterProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto mt-12 h-64 max-w-4xl" />}>
      <WriterProfileContent params={params} />
    </Suspense>
  );
}
