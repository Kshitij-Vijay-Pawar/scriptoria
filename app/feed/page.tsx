"use client";

import * as React from "react";
import Link from "next/link";
import { Feather, Send } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FeedPost, ScriptLaunch } from "@/lib/db/schema";
import { Button, EmptyState, Skeleton, Textarea } from "@/components/ui";
import { LicenseBadge } from "@/features/social/components/license-badge";

interface FeedPostRow {
  post: FeedPost;
  authorName: string;
  authorHandle: string | null;
}

interface LaunchRow {
  launch: ScriptLaunch;
  authorName: string;
  authorHandle: string | null;
}

export default function CommunityFeedPage() {
  const queryClient = useQueryClient();
  const [content, setContent] = React.useState("");

  const { data: feed, isLoading: loadingFeed } = useQuery({
    queryKey: ["public-feed"],
    queryFn: async () => {
      const res = await fetch("/api/feed");
      if (!res.ok) throw new Error("Failed to load feed");
      const body = (await res.json()) as { posts: FeedPostRow[] };
      return body.posts;
    },
  });

  const { data: launches } = useQuery({
    queryKey: ["public-launches"],
    queryFn: async () => {
      const res = await fetch("/api/launches");
      if (!res.ok) throw new Error("Failed to load launches");
      const body = (await res.json()) as { launches: LaunchRow[] };
      return body.launches;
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

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      <header className="border-b border-border-subtle bg-elevated">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2">
            <Feather className="h-4 w-4 text-accent-ink" />
            <span className="font-serif text-xl">Scriptoria Launchpad</span>
          </Link>
          <Link href="/studio" className="text-xs font-medium text-accent-ink hover:underline">
            Open Private Studio
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-6 py-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!content.trim()) return;
              postMutation.mutate();
            }}
            className="rounded-lg border border-border-subtle bg-elevated p-4"
          >
            <Textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Share a logline, scene beat, or script launch update..."
            />
            {postMutation.error ? (
              <p className="mt-2 text-xs text-status-danger">
                {postMutation.error.message}
              </p>
            ) : null}
            <div className="mt-3 flex justify-end">
              <Button type="submit" size="sm" disabled={postMutation.isPending}>
                <Send className="h-3.5 w-3.5" />
                Post
              </Button>
            </div>
          </form>

          {loadingFeed ? (
            <Skeleton className="h-32 w-full" />
          ) : !feed || feed.length === 0 ? (
            <EmptyState
              title="No community posts yet"
              description="Writers who opt into public sharing can post loglines and launches here."
            />
          ) : (
            <div className="space-y-3">
              {feed.map(({ post, authorName, authorHandle }) => (
                <article
                  key={post.id}
                  className="rounded-lg border border-border-subtle bg-elevated p-4"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-primary">
                      {authorName}
                      {authorHandle ? (
                        <span className="ml-1.5 text-ink-muted">
                          @{authorHandle}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-ink-muted">
                      {new Date(post.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-ink-secondary">
                    {post.content}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <h2 className="font-serif text-xl text-ink-primary">
            Script Launches
          </h2>
          {!launches || launches.length === 0 ? (
            <p className="text-xs text-ink-muted">
              No public script launches yet.
            </p>
          ) : (
            <div className="space-y-3">
              {launches.map(({ launch, authorName }) => (
                <Link
                  key={launch.id}
                  href={`/launch/${launch.slug}`}
                  className="block rounded-lg border border-border-subtle bg-elevated p-4 transition-colors hover:border-border-strong"
                >
                  <div className="flex items-center justify-between gap-2">
                    <LicenseBadge licenseType={launch.licenseType} />
                    <span className="text-[11px] text-ink-muted">
                      {authorName}
                    </span>
                  </div>
                  <h3 className="mt-2 font-serif text-lg text-ink-primary">
                    {launch.title}
                  </h3>
                  {launch.logline ? (
                    <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">
                      {launch.logline}
                    </p>
                  ) : null}
                </Link>
              ))}
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
