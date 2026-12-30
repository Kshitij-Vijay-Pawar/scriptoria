"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Eye,
  Heart,
  MessageSquare,
  Send,
  Share2,
  Trash2,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PublishedScriptSnapshot } from "@/lib/db/schema";
import { authClient } from "@/lib/auth/client";
import { Badge, Button, Textarea } from "@/components/ui";
import { LicenseBadge } from "./license-badge";
import { FollowWriterButton } from "./follow-writer-button";
import { cn } from "@/lib/utils";

type ReaderFontSize = "sm" | "md" | "lg";
type ReaderTheme = "paper" | "sepia" | "dark";

interface CommentItem {
  id: string;
  userId: string;
  content: string;
  createdAt: string;
  authorName: string;
  authorHandle: string | null;
}

export interface ScriptReaderViewProps {
  slug: string;
  title: string;
  logline: string | null;
  genre: string | null;
  licenseType: "free_to_film" | "read_only";
  publishedAt: string;
  snapshot: PublishedScriptSnapshot;
  authorId: string;
  authorName: string;
  authorHandle: string | null;
  authorFollowersCount: number;
  initialStats: {
    likesCount: number;
    bookmarksCount: number;
    commentsCount: number;
    viewsCount: number;
    viewerLiked: boolean;
    viewerBookmarked: boolean;
    viewerFollowing: boolean;
  };
}

export function ScriptReaderView({
  slug,
  title,
  logline,
  genre,
  licenseType,
  publishedAt,
  snapshot,
  authorId,
  authorName,
  authorHandle,
  authorFollowersCount,
  initialStats,
}: ScriptReaderViewProps) {
  const queryClient = useQueryClient();
  const session = authClient.useSession();
  const currentUserId = session.data?.user?.id ?? null;

  const [fontSize, setFontSize] = React.useState<ReaderFontSize>("md");
  const [readerTheme, setReaderTheme] = React.useState<ReaderTheme>("paper");
  const [viewsCount, setViewsCount] = React.useState(initialStats.viewsCount);
  const [likesCount, setLikesCount] = React.useState(initialStats.likesCount);
  const [bookmarksCount, setBookmarksCount] = React.useState(
    initialStats.bookmarksCount,
  );
  const [liked, setLiked] = React.useState(initialStats.viewerLiked);
  const [bookmarked, setBookmarked] = React.useState(
    initialStats.viewerBookmarked,
  );
  const [followersCount, setFollowersCount] = React.useState(
    authorFollowersCount,
  );
  const [copied, setCopied] = React.useState(false);
  const [commentText, setCommentText] = React.useState("");
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);

  // Record a view once per page mount
  React.useEffect(() => {
    let active = true;
    void fetch(`/api/launches/${encodeURIComponent(slug)}/view`, {
      method: "POST",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { viewCount?: number } | null) => {
        if (active && typeof data?.viewCount === "number") {
          setViewsCount(data.viewCount);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [slug]);

  const { data: comments = [] } = useQuery({
    queryKey: ["launch-comments", slug],
    queryFn: async (): Promise<CommentItem[]> => {
      const res = await fetch(
        `/api/launches/${encodeURIComponent(slug)}/comments`,
      );
      if (!res.ok) return [];
      const body = (await res.json()) as { comments: CommentItem[] };
      return body.comments;
    },
  });

  const engageMutation = useMutation({
    mutationFn: async (type: "like" | "bookmark") => {
      const res = await fetch(
        `/api/launches/${encodeURIComponent(slug)}/engage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type }),
        },
      );
      if (res.status === 401) {
        throw new Error("Please sign in to like or bookmark scripts.");
      }
      if (!res.ok) throw new Error("Failed to update engagement");
      return {
        type,
        ...(await res.json()),
      } as {
        type: "like" | "bookmark";
        active: boolean;
        likesCount: number;
        bookmarksCount: number;
      };
    },
    onSuccess: (data) => {
      setActionMessage(null);
      setLikesCount(data.likesCount);
      setBookmarksCount(data.bookmarksCount);
      if (data.type === "like") setLiked(data.active);
      if (data.type === "bookmark") setBookmarked(data.active);
    },
    onError: (err) => {
      setActionMessage(err instanceof Error ? err.message : "Action failed");
    },
  });

  const commentMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(
        `/api/launches/${encodeURIComponent(slug)}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: commentText }),
        },
      );
      if (res.status === 401) {
        throw new Error("Please sign in to leave a comment.");
      }
      if (!res.ok) throw new Error("Failed to post comment");
      return res.json();
    },
    onSuccess: () => {
      setCommentText("");
      setActionMessage(null);
      void queryClient.invalidateQueries({
        queryKey: ["launch-comments", slug],
      });
    },
    onError: (err) => {
      setActionMessage(err instanceof Error ? err.message : "Comment failed");
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId: string) => {
      const res = await fetch(
        `/api/launches/${encodeURIComponent(slug)}/comments`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ commentId }),
        },
      );
      if (!res.ok) throw new Error("Failed to delete comment");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["launch-comments", slug],
      });
    },
  });

  const totalWords = React.useMemo(() => {
    let words = 0;
    for (const scene of snapshot.scenes) {
      for (const line of scene.lines) {
        if (line.type === "note") continue;
        words += line.text.split(/\s+/).filter(Boolean).length;
      }
    }
    return words;
  }, [snapshot.scenes]);

  const readMinutes = Math.max(1, Math.ceil(totalWords / 180));

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  }

  function jumpToScene(index: number) {
    const el = document.getElementById(`reader-scene-${index}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const readerThemeStyle: React.CSSProperties =
    readerTheme === "dark"
      ? {
          backgroundColor: "#17171a",
          color: "#e8e6e1",
          borderColor: "#2e2e34",
        }
      : readerTheme === "sepia"
        ? {
            backgroundColor: "#f6efe2",
            color: "#2c241b",
            borderColor: "#dfd3be",
          }
        : {
            backgroundColor: "#ffffff",
            color: "#1a1918",
            borderColor: "#e5e2dc",
          };

  const readerFontStyle: React.CSSProperties =
    fontSize === "sm"
      ? { fontSize: "13px", lineHeight: 1.25 }
      : fontSize === "lg"
        ? { fontSize: "19px", lineHeight: 1.45 }
        : { fontSize: "16px", lineHeight: 1.35 };

  const pageThemeStyle: React.CSSProperties | undefined =
    readerTheme === "dark"
      ? { backgroundColor: "#0f0f12" }
      : readerTheme === "sepia"
        ? { backgroundColor: "#efe6d5" }
        : undefined;

  return (
    <div
      style={pageThemeStyle}
      className="min-h-screen bg-canvas text-ink-primary transition-colors"
    >
      {/* Sticky Reader Format Toolbar */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-elevated/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/feed"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Feed</span>
          </Link>

          {/* Story Read Format Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {snapshot.scenes.length > 1 ? (
              <select
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  if (!Number.isNaN(idx)) jumpToScene(idx);
                }}
                defaultValue="0"
                aria-label="Jump to scene"
                className="hidden max-w-[180px] rounded-md border border-border-subtle bg-surface px-2 py-1 text-xs text-ink-primary sm:block"
              >
                {snapshot.scenes.map((sc, idx) => (
                  <option key={idx} value={idx}>
                    {idx + 1}. {sc.heading}
                  </option>
                ))}
              </select>
            ) : null}

            <div className="flex items-center rounded-md border border-border-subtle bg-surface p-0.5 text-[11px]">
              {(["sm", "md", "lg"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setFontSize(sz)}
                  className={cn(
                    "rounded-xs px-2 py-0.5 uppercase cursor-pointer",
                    fontSize === sz
                      ? "bg-elevated font-semibold text-ink-primary shadow-2xs"
                      : "text-ink-muted hover:text-ink-primary",
                  )}
                  title={`Font size: ${sz.toUpperCase()}`}
                >
                  {sz}
                </button>
              ))}
            </div>

            <div className="flex items-center rounded-md border border-border-subtle bg-surface p-0.5 text-[11px]">
              {(
                [
                  { id: "paper", label: "Paper" },
                  { id: "sepia", label: "Sepia" },
                  { id: "dark", label: "Dark" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setReaderTheme(t.id)}
                  className={cn(
                    "rounded-xs px-2 py-0.5 cursor-pointer",
                    readerTheme === t.id
                      ? "bg-elevated font-semibold text-ink-primary shadow-2xs"
                      : "text-ink-muted hover:text-ink-primary",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {/* Story Header & Author Bar */}
        <div className="mb-8 border-b border-border-subtle pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <LicenseBadge licenseType={licenseType} />
            {genre ? <Badge>{genre}</Badge> : null}
            <span className="text-xs text-ink-muted">
              {snapshot.scenes.length} scene
              {snapshot.scenes.length === 1 ? "" : "s"} • ~{readMinutes} min read
            </span>
          </div>

          <h1 className="mt-3 font-serif text-4xl text-ink-primary">{title}</h1>

          {logline ? (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
              {logline}
            </p>
          ) : null}

          <p className="mt-2 text-xs text-ink-muted">
            {licenseType === "free_to_film"
              ? "Open license: Free to read and completely free to use for making stories."
              : "Read-only license: Free to read publicly; cannot be used for making stories without author permission."}
          </p>

          {/* Author & Follow Row */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border-subtle bg-elevated p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-border-subtle bg-surface font-serif text-sm font-semibold text-ink-primary">
                {authorName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  {authorHandle ? (
                    <Link
                      href={`/@${authorHandle}`}
                      className="text-sm font-medium text-ink-primary hover:text-accent-ink hover:underline"
                    >
                      {authorName}
                    </Link>
                  ) : (
                    <span className="text-sm font-medium text-ink-primary">
                      {authorName}
                    </span>
                  )}
                  {authorHandle ? (
                    <Link
                      href={`/@${authorHandle}`}
                      className="font-mono text-xs text-ink-muted hover:text-ink-primary"
                    >
                      @{authorHandle}
                    </Link>
                  ) : null}
                </div>
                <p className="text-xs text-ink-muted">
                  {followersCount} follower{followersCount === 1 ? "" : "s"} •
                  Published{" "}
                  {new Date(publishedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>
            </div>

            {authorHandle && currentUserId !== authorId ? (
              <FollowWriterButton
                handle={authorHandle}
                initialFollowing={initialStats.viewerFollowing}
                initialFollowersCount={followersCount}
                onChanged={(next) => setFollowersCount(next.followersCount)}
              />
            ) : null}
          </div>

          {/* Engagement Bar: Views, Likes, Bookmarks, Comments, Share */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-elevated px-3 py-1.5 text-xs text-ink-secondary">
                <Eye className="h-3.5 w-3.5" />
                <span>{viewsCount} views</span>
              </span>

              <button
                type="button"
                disabled={engageMutation.isPending}
                onClick={() => engageMutation.mutate("like")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  liked
                    ? "border-accent-seal bg-accent-seal/10 text-accent-seal"
                    : "border-border-subtle bg-elevated text-ink-secondary hover:border-border-strong hover:text-ink-primary",
                )}
              >
                <Heart className={cn("h-3.5 w-3.5", liked && "fill-current")} />
                <span>{likesCount}</span>
              </button>

              <button
                type="button"
                disabled={engageMutation.isPending}
                onClick={() => engageMutation.mutate("bookmark")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  bookmarked
                    ? "border-accent-ink bg-accent-ink/10 text-accent-ink"
                    : "border-border-subtle bg-elevated text-ink-secondary hover:border-border-strong hover:text-ink-primary",
                )}
              >
                <Bookmark
                  className={cn("h-3.5 w-3.5", bookmarked && "fill-current")}
                />
                <span>{bookmarked ? "Bookmarked" : "Bookmark"}</span>
                <span className="font-mono text-[11px] opacity-80">
                  ({bookmarksCount})
                </span>
              </button>

              <a
                href="#script-comments"
                className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-elevated px-3 py-1.5 text-xs text-ink-secondary hover:border-border-strong hover:text-ink-primary"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>{comments.length} comments</span>
              </a>
            </div>

            <Button variant="secondary" size="sm" onClick={handleShare}>
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Link Copied
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </>
              )}
            </Button>
          </div>

          {actionMessage ? (
            <p className="mt-2 text-xs text-status-danger">{actionMessage}</p>
          ) : null}
        </div>

        {/* Screenplay Reader Sheet */}
        <article
          style={{ ...readerThemeStyle, ...readerFontStyle }}
          className="screenplay-sheet mx-auto rounded-md border transition-colors"
        >
          {snapshot.scenes.map((scene, idx) => (
            <div key={idx} id={`reader-scene-${idx}`} className="mb-6 scroll-mt-20">
              {scene.lines
                .filter((line) => line.type !== "note")
                .map((line, lIdx) => (
                  <p
                    key={lIdx}
                    className={
                      line.type === "sceneHeading"
                        ? "sp-scene-heading"
                        : line.type === "character"
                          ? "sp-character"
                          : line.type === "dialogue"
                            ? "sp-dialogue"
                            : line.type === "parenthetical"
                              ? "sp-parenthetical"
                              : line.type === "transition"
                                ? "sp-transition"
                                : line.type === "shot"
                                  ? "sp-shot"
                                  : line.type === "heading1"
                                    ? "sp-heading-1"
                                    : line.type === "heading2"
                                      ? "sp-heading-2"
                                      : line.type === "heading3"
                                        ? "sp-heading-3"
                                        : "sp-action"
                    }
                  >
                    {line.text}
                  </p>
                ))}
            </div>
          ))}
        </article>

        {/* Comments Section */}
        <section
          id="script-comments"
          className="mt-10 rounded-xl border border-border-subtle bg-elevated p-6"
        >
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-accent-ink" />
            <h2 className="font-serif text-xl text-ink-primary">
              Reader Comments ({comments.length})
            </h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!commentText.trim()) return;
              commentMutation.mutate();
            }}
            className="mt-4"
          >
            <Textarea
              rows={3}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Share feedback, favorite lines, or thoughts on this script..."
            />
            <div className="mt-2.5 flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={commentMutation.isPending || !commentText.trim()}
              >
                <Send className="h-3.5 w-3.5" />
                {commentMutation.isPending ? "Posting..." : "Post Comment"}
              </Button>
            </div>
          </form>

          <div className="mt-6 space-y-3">
            {comments.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No comments yet. Be the first reader to leave feedback!
              </p>
            ) : (
              comments.map((comment) => (
                <div
                  key={comment.id}
                  className="rounded-lg border border-border-subtle bg-surface/60 p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      {comment.authorHandle ? (
                        <Link
                          href={`/@${comment.authorHandle}`}
                          className="font-medium text-ink-primary hover:underline"
                        >
                          {comment.authorName}
                        </Link>
                      ) : (
                        <span className="font-medium text-ink-primary">
                          {comment.authorName}
                        </span>
                      )}
                      {comment.authorHandle ? (
                        <span className="font-mono text-[11px] text-ink-muted">
                          @{comment.authorHandle}
                        </span>
                      ) : null}
                      <span className="text-ink-muted">
                        • {new Date(comment.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    {currentUserId === comment.userId ? (
                      <button
                        type="button"
                        onClick={() => deleteCommentMutation.mutate(comment.id)}
                        title="Delete comment"
                        className="text-ink-muted hover:text-status-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-ink-secondary">
                    {comment.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
