"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bookmark,
  BookOpen,
  Check,
  Compass,
  Eye,
  Film,
  Heart,
  MessageSquare,
  Search,
  Send,
  Share2,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FeedPost, ScriptLaunch } from "@/lib/db/schema";
import { authClient } from "@/lib/auth/client";
import { BrandLogo } from "@/components/ui/brand-logo";
import {
  Badge,
  Button,
  buttonVariants,
  EmptyState,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { LicenseBadge } from "@/features/social/components/license-badge";
import { FollowWriterButton } from "@/features/social/components/follow-writer-button";
import { cn } from "@/lib/utils";

interface FeedPostRow {
  post: FeedPost;
  authorName: string;
  authorHandle: string | null;
}

interface LaunchRow {
  launch: ScriptLaunch;
  authorId: string;
  authorName: string;
  authorHandle: string | null;
  authorAvatarUrl: string | null;
  stats: {
    likesCount: number;
    bookmarksCount: number;
    commentsCount: number;
    viewsCount: number;
    viewerLiked: boolean;
    viewerBookmarked: boolean;
    viewerFollowing: boolean;
  };
}

interface WriterSearchRow {
  id: string;
  displayName: string;
  handle: string;
  bio: string | null;
  avatarUrl: string | null;
  followersCount: number;
  scriptsCount: number;
  viewerFollowing: boolean;
}

type FeedFilter =
  | "all"
  | "following"
  | "bookmarked"
  | "read_only"
  | "free_to_film";

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "W"
  );
}

export default function CommunityFeedPage() {
  const queryClient = useQueryClient();
  const session = authClient.useSession();
  const currentUserId = session.data?.user?.id ?? null;

  const [content, setContent] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [feedFilter, setFeedFilter] = React.useState<FeedFilter>("all");
  const [genreFilter, setGenreFilter] = React.useState<string>("all");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [engageNotice, setEngageNotice] = React.useState<string | null>(null);

  const { data: launches = [], isLoading: loadingLaunches } = useQuery({
    queryKey: ["public-launches"],
    queryFn: async () => {
      const res = await fetch("/api/launches");
      if (!res.ok) throw new Error("Failed to load published scripts");
      const body = (await res.json()) as { launches: LaunchRow[] };
      return body.launches;
    },
  });

  const { data: feed = [], isLoading: loadingFeed } = useQuery({
    queryKey: ["public-feed"],
    queryFn: async () => {
      const res = await fetch("/api/feed");
      if (!res.ok) throw new Error("Failed to load feed");
      const body = (await res.json()) as { posts: FeedPostRow[] };
      return body.posts;
    },
  });

  // Live writer search by @username or name (also powers "Who to Follow")
  const { data: matchedWriters = [] } = useQuery({
    queryKey: ["social-writers", search.trim()],
    queryFn: async (): Promise<WriterSearchRow[]> => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/social/search?${params.toString()}`);
      if (!res.ok) return [];
      const body = (await res.json()) as { writers: WriterSearchRow[] };
      return body.writers;
    },
  });

  const { data: suggestedWriters = [] } = useQuery({
    queryKey: ["social-writers-suggested"],
    queryFn: async (): Promise<WriterSearchRow[]> => {
      const res = await fetch("/api/social/search");
      if (!res.ok) return [];
      const body = (await res.json()) as { writers: WriterSearchRow[] };
      return body.writers.slice(0, 5);
    },
  });

  const engageMutation = useMutation({
    mutationFn: async ({
      slug,
      type,
    }: {
      slug: string;
      type: "like" | "bookmark";
    }) => {
      const res = await fetch(
        `/api/launches/${encodeURIComponent(slug)}/engage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type }),
        },
      );
      if (res.status === 401) {
        throw new Error("Sign in to like or bookmark scripts.");
      }
      if (!res.ok) throw new Error("Failed to update engagement");
      return res.json();
    },
    onSuccess: () => {
      setEngageNotice(null);
      void queryClient.invalidateQueries({ queryKey: ["public-launches"] });
    },
    onError: (err) => {
      setEngageNotice(err instanceof Error ? err.message : "Action failed");
    },
  });

  const postMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) throw new Error("Sign in to post to the community feed");
    },
    onSuccess: () => {
      setContent("");
      void queryClient.invalidateQueries({ queryKey: ["public-feed"] });
    },
  });

  const genres = React.useMemo(() => {
    const set = new Set<string>();
    for (const row of launches) {
      if (row.launch.genre?.trim()) {
        set.add(row.launch.genre.trim());
      }
    }
    return Array.from(set).sort();
  }, [launches]);

  const filteredLaunches = React.useMemo(() => {
    const q = search.trim().replace(/^@/, "").toLowerCase();
    return launches.filter(({ launch, authorName, authorHandle, stats }) => {
      if (feedFilter === "read_only" && launch.licenseType !== "read_only") {
        return false;
      }
      if (
        feedFilter === "free_to_film" &&
        launch.licenseType !== "free_to_film"
      ) {
        return false;
      }
      if (feedFilter === "bookmarked" && !stats.viewerBookmarked) {
        return false;
      }
      if (feedFilter === "following" && !stats.viewerFollowing) {
        return false;
      }
      if (
        genreFilter !== "all" &&
        (launch.genre?.trim().toLowerCase() ?? "") !== genreFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        launch.title.toLowerCase().includes(q) ||
        (launch.logline?.toLowerCase().includes(q) ?? false) ||
        (launch.genre?.toLowerCase().includes(q) ?? false) ||
        authorName.toLowerCase().includes(q) ||
        (authorHandle?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [launches, feedFilter, genreFilter, search]);

  async function handleShare(slug: string, id: string) {
    const url = `${window.location.origin}/launch/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      {/* Sticky Social Header */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-elevated/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <BrandLogo className="h-6 w-6 shrink-0" />
            <span className="font-serif text-xl tracking-tight">
              Scriptoria
            </span>
          </Link>

          <div className="relative hidden max-w-lg flex-1 md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search @username, writers, stories, or genres..."
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/settings/profile"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              <User className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Profile</span>
            </Link>
            <Link
              href="/studio"
              className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
            >
              Open Studio
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Left Navigation Rail (X.com style on desktop/TV) */}
        <aside className="hidden xl:col-span-2 xl:block">
          <nav className="sticky top-20 space-y-1 text-sm">
            {(
              [
                { id: "all", label: "For You", icon: Compass },
                { id: "following", label: "Following", icon: Users },
                { id: "bookmarked", label: "Bookmarks", icon: Bookmark },
                { id: "free_to_film", label: "Free to Make", icon: Sparkles },
                { id: "read_only", label: "Read Only", icon: BookOpen },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFeedFilter(item.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer",
                    feedFilter === item.id
                      ? "bg-elevated font-semibold text-ink-primary shadow-2xs"
                      : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <div className="my-3 border-t border-border-subtle" />

            <Link
              href="/settings/profile"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-ink-secondary transition-colors hover:bg-elevated/60 hover:text-ink-primary"
            >
              <User className="h-4 w-4" />
              <span>My Profile</span>
            </Link>
          </nav>
        </aside>

        {/* Center Timeline: Search People + Genre Filter + Stories Feed */}
        <section className="space-y-5 lg:col-span-8 xl:col-span-6">
          {/* Mobile Search */}
          <div className="relative md:hidden">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search @username, writers, stories, or genres..."
              className="pl-8 text-xs"
            />
          </div>

          {/* Timeline Tabs (visible on < xl, plus quick genre filter row) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5 xl:hidden">
              {(
                [
                  { id: "all", label: "For You" },
                  { id: "following", label: "Following" },
                  { id: "bookmarked", label: "Bookmarks" },
                  { id: "free_to_film", label: "Free to Make" },
                  { id: "read_only", label: "Read Only" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFeedFilter(tab.id)}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    feedFilter === tab.id
                      ? "border-accent-ink bg-accent-ink text-elevated"
                      : "border-border-subtle bg-elevated text-ink-secondary hover:text-ink-primary",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search Stories by Genre */}
            {genres.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Genre:
                </span>
                <button
                  type="button"
                  onClick={() => setGenreFilter("all")}
                  className={cn(
                    "rounded-sm px-2 py-0.5 text-xs transition-colors cursor-pointer",
                    genreFilter === "all"
                      ? "bg-elevated font-semibold text-ink-primary border border-border-strong"
                      : "text-ink-secondary hover:text-ink-primary",
                  )}
                >
                  All
                </button>
                {genres.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenreFilter(g)}
                    className={cn(
                      "rounded-sm px-2 py-0.5 text-xs transition-colors cursor-pointer",
                      genreFilter === g
                        ? "bg-elevated font-semibold text-ink-primary border border-border-strong"
                        : "text-ink-secondary hover:text-ink-primary",
                    )}
                  >
                    {g}
                  </button>
                ))}
              </div>
            ) : null}

            {engageNotice ? (
              <p className="text-xs text-status-danger">{engageNotice}</p>
            ) : null}
          </div>

          {/* Matching Writers when searching by @username or name */}
          {search.trim().length > 0 ? (
            <div className="rounded-xl border border-border-subtle bg-elevated p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Writers matching &ldquo;{search.trim()}&rdquo; (
                  {matchedWriters.length})
                </h2>
              </div>
              {matchedWriters.length === 0 ? (
                <p className="mt-2 text-xs text-ink-muted">
                  No writers found with that username.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {matchedWriters.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface/60 px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {w.avatarUrl ? (
                          <img
                            src={w.avatarUrl}
                            alt={w.displayName}
                            className="h-9 w-9 shrink-0 rounded-full border border-border-subtle object-cover"
                          />
                        ) : (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-elevated font-serif text-xs font-semibold text-ink-primary">
                            {getInitials(w.displayName)}
                          </span>
                        )}
                        <div className="min-w-0">
                          <Link
                            href={`/@${w.handle}`}
                            className="block truncate text-sm font-medium text-ink-primary hover:text-accent-ink hover:underline"
                          >
                            {w.displayName}
                          </Link>
                          <p className="font-mono text-[11px] text-ink-muted">
                            @{w.handle} • {w.followersCount} followers •{" "}
                            {w.scriptsCount} stories
                          </p>
                        </div>
                      </div>

                      {currentUserId !== w.id ? (
                        <FollowWriterButton
                          handle={w.handle}
                          initialFollowing={w.viewerFollowing}
                          initialFollowersCount={w.followersCount}
                          onChanged={() => {
                            void queryClient.invalidateQueries({
                              queryKey: ["public-launches"],
                            });
                            void queryClient.invalidateQueries({
                              queryKey: ["social-writers"],
                            });
                          }}
                        />
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {/* Published Scripts Stream */}
          {loadingLaunches ? (
            <div className="space-y-4">
              <Skeleton className="h-56 w-full" />
              <Skeleton className="h-56 w-full" />
            </div>
          ) : filteredLaunches.length === 0 ? (
            <EmptyState
              icon={<Film className="h-5 w-5" />}
              title="No stories found"
              description={
                feedFilter === "bookmarked"
                  ? "Bookmark any script in the feed to save it for reading later."
                  : feedFilter === "following"
                    ? "Follow writers to see their published scripts here."
                    : "Publish a story from Story Settings to share it with readers here."
              }
              action={
                <Link
                  href="/studio"
                  className={cn(
                    buttonVariants({ variant: "primary", size: "sm" }),
                  )}
                >
                  Go to Your Studio
                </Link>
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredLaunches.map(
                ({
                  launch,
                  authorId,
                  authorName,
                  authorHandle,
                  authorAvatarUrl,
                  stats,
                }) => {
                  const snapshot = launch.publishedSnapshotJson;
                  const sceneCount = snapshot?.scenes?.length ?? 0;
                  const previewLines = (
                    snapshot?.scenes?.[0]?.lines ?? []
                  ).slice(0, 5);

                  return (
                    <article
                      key={launch.id}
                      className="overflow-hidden rounded-xl border border-border-subtle bg-elevated shadow-2xs transition-colors hover:border-border-strong"
                    >
                      {/* Post Author Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {authorAvatarUrl ? (
                            <img
                              src={authorAvatarUrl}
                              alt={authorName}
                              className="h-9 w-9 shrink-0 rounded-full border border-border-subtle object-cover"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface font-serif text-xs font-semibold text-ink-primary">
                              {getInitials(authorName)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm">
                              {authorHandle ? (
                                <Link
                                  href={`/@${authorHandle}`}
                                  className="truncate font-medium text-ink-primary hover:text-accent-ink hover:underline"
                                >
                                  {authorName}
                                </Link>
                              ) : (
                                <span className="truncate font-medium text-ink-primary">
                                  {authorName}
                                </span>
                              )}
                              {authorHandle ? (
                                <Link
                                  href={`/@${authorHandle}`}
                                  className="truncate font-mono text-xs text-ink-muted hover:text-ink-primary"
                                >
                                  @{authorHandle}
                                </Link>
                              ) : null}
                            </div>
                            <p className="text-[11px] text-ink-muted">
                              {new Date(launch.publishedAt).toLocaleDateString(
                                undefined,
                                {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                },
                              )}
                              {sceneCount > 0
                                ? ` • ${sceneCount} scene${sceneCount === 1 ? "" : "s"}`
                                : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {launch.genre ? (
                            <button
                              type="button"
                              onClick={() => setGenreFilter(launch.genre!)}
                              className="text-[11px] text-ink-muted hover:text-ink-primary hover:underline cursor-pointer"
                            >
                              {launch.genre}
                            </button>
                          ) : null}
                          <LicenseBadge licenseType={launch.licenseType} />
                          {authorHandle && currentUserId !== authorId ? (
                            <FollowWriterButton
                              handle={authorHandle}
                              initialFollowing={stats.viewerFollowing}
                              initialFollowersCount={0}
                              onChanged={() => {
                                void queryClient.invalidateQueries({
                                  queryKey: ["public-launches"],
                                });
                              }}
                            />
                          ) : null}
                        </div>
                      </div>

                      {/* Title & Logline */}
                      <div className="px-5 pt-3">
                        <Link
                          href={`/launch/${launch.slug}`}
                          className="group block"
                        >
                          <h2 className="font-serif text-2xl text-ink-primary transition-colors group-hover:text-accent-ink">
                            {launch.title}
                          </h2>
                          {launch.logline ? (
                            <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                              {launch.logline}
                            </p>
                          ) : null}
                        </Link>
                      </div>

                      {/* Screenplay Excerpt Preview */}
                      {previewLines.length > 0 ? (
                        <Link
                          href={`/launch/${launch.slug}`}
                          className="mx-5 mt-3.5 block rounded-md border border-border-subtle bg-surface/70 p-4 font-screenplay text-xs leading-relaxed text-ink-primary transition-colors hover:border-border-strong"
                        >
                          {previewLines.map((line, idx) => (
                            <p
                              key={idx}
                              className={cn(
                                "truncate",
                                line.type === "sceneHeading" &&
                                  "mb-1.5 font-bold uppercase",
                                line.type === "character" &&
                                  "mt-1.5 pl-12 font-semibold uppercase sm:pl-16",
                                line.type === "dialogue" &&
                                  "pl-6 text-ink-primary sm:pl-8",
                                line.type === "parenthetical" &&
                                  "pl-10 italic text-ink-secondary sm:pl-12",
                                line.type === "transition" &&
                                  "text-right uppercase text-ink-secondary",
                                line.type === "action" &&
                                  "mb-1 text-ink-secondary",
                              )}
                            >
                              {line.text}
                            </p>
                          ))}
                          <p className="mt-2 font-sans text-[11px] font-medium text-accent-ink">
                            Continue reading full script →
                          </p>
                        </Link>
                      ) : null}

                      {/* Social Action Footer */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-surface/40 px-5 py-2.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-ink-muted"
                            title="Views"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>{stats.viewsCount}</span>
                          </span>

                          <button
                            type="button"
                            disabled={engageMutation.isPending}
                            onClick={() =>
                              engageMutation.mutate({
                                slug: launch.slug,
                                type: "like",
                              })
                            }
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition-colors cursor-pointer",
                              stats.viewerLiked
                                ? "font-medium text-accent-seal"
                                : "text-ink-secondary hover:bg-elevated hover:text-ink-primary",
                            )}
                          >
                            <Heart
                              className={cn(
                                "h-3.5 w-3.5",
                                stats.viewerLiked && "fill-current",
                              )}
                            />
                            <span>{stats.likesCount}</span>
                          </button>

                          <Link
                            href={`/launch/${launch.slug}#script-comments`}
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-ink-secondary transition-colors hover:bg-elevated hover:text-ink-primary"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>{stats.commentsCount}</span>
                          </Link>

                          <button
                            type="button"
                            disabled={engageMutation.isPending}
                            onClick={() =>
                              engageMutation.mutate({
                                slug: launch.slug,
                                type: "bookmark",
                              })
                            }
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition-colors cursor-pointer",
                              stats.viewerBookmarked
                                ? "font-medium text-accent-ink"
                                : "text-ink-secondary hover:bg-elevated hover:text-ink-primary",
                            )}
                          >
                            <Bookmark
                              className={cn(
                                "h-3.5 w-3.5",
                                stats.viewerBookmarked && "fill-current",
                              )}
                            />
                            <span>{stats.bookmarksCount}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleShare(launch.slug, launch.id)
                            }
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-ink-secondary transition-colors hover:bg-elevated hover:text-ink-primary cursor-pointer"
                          >
                            {copiedId === launch.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-accent-ink" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="h-3.5 w-3.5" />
                                <span>Share</span>
                              </>
                            )}
                          </button>
                        </div>

                        <Link
                          href={`/launch/${launch.slug}`}
                          className={cn(
                            buttonVariants({ variant: "primary", size: "sm" }),
                          )}
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          Read Script
                        </Link>
                      </div>
                    </article>
                  );
                },
              )}
            </div>
          )}
        </section>

        {/* Right Sidebar: Writers to Follow + Writer Updates */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Who to Follow */}
          {suggestedWriters.length > 0 ? (
            <div className="rounded-xl border border-border-subtle bg-elevated p-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-accent-ink" />
                <h2 className="font-serif text-lg text-ink-primary">
                  Writers to Follow
                </h2>
              </div>
              <div className="mt-3 space-y-2.5">
                {suggestedWriters.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface font-serif text-xs font-semibold text-ink-primary">
                        {getInitials(w.displayName)}
                      </span>
                      <div className="min-w-0">
                        <Link
                          href={`/@${w.handle}`}
                          className="block truncate text-xs font-medium text-ink-primary hover:text-accent-ink hover:underline"
                        >
                          {w.displayName}
                        </Link>
                        <p className="truncate font-mono text-[10px] text-ink-muted">
                          @{w.handle} • {w.scriptsCount} stories
                        </p>
                      </div>
                    </div>
                    {currentUserId !== w.id ? (
                      <FollowWriterButton
                        handle={w.handle}
                        initialFollowing={w.viewerFollowing}
                        initialFollowersCount={w.followersCount}
                        onChanged={() => {
                          void queryClient.invalidateQueries({
                            queryKey: ["public-launches"],
                          });
                          void queryClient.invalidateQueries({
                            queryKey: ["social-writers-suggested"],
                          });
                        }}
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Writer Updates */}
          <div className="rounded-xl border border-border-subtle bg-elevated p-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent-ink" />
              <h2 className="font-serif text-lg text-ink-primary">
                Writer Updates
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Share a logline, beat, or announcement with readers.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!content.trim()) return;
                postMutation.mutate();
              }}
              className="mt-3"
            >
              <Textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="What are you writing today?"
                className="text-xs"
              />
              {postMutation.error ? (
                <p className="mt-1.5 text-xs text-status-danger">
                  {postMutation.error.message}
                </p>
              ) : null}
              <div className="mt-2.5 flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={postMutation.isPending || !content.trim()}
                >
                  <Send className="h-3.5 w-3.5" />
                  Post Update
                </Button>
              </div>
            </form>
          </div>

          <div className="space-y-2.5">
            {loadingFeed ? (
              <Skeleton className="h-24 w-full" />
            ) : feed.length === 0 ? (
              <div className="rounded-lg border border-border-subtle bg-elevated p-4 text-xs text-ink-muted">
                No writer updates yet.
              </div>
            ) : (
              feed.map(({ post, authorName, authorHandle }) => (
                <article
                  key={post.id}
                  className="rounded-lg border border-border-subtle bg-elevated p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-ink-primary">
                      {authorHandle ? (
                        <Link
                          href={`/@${authorHandle}`}
                          className="hover:underline"
                        >
                          {authorName}
                        </Link>
                      ) : (
                        authorName
                      )}
                      {authorHandle ? (
                        <Link
                          href={`/@${authorHandle}`}
                          className="ml-1 font-mono text-ink-muted hover:text-ink-primary"
                        >
                          @{authorHandle}
                        </Link>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-[10px] text-ink-muted">
                      {new Date(post.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-ink-secondary">
                    {post.content}
                  </p>
                </article>
              ))
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
