"use client";

import * as React from "react";
import Link from "next/link";
import { Bookmark, Eye, Heart, MessageSquare } from "lucide-react";
import type { ScriptLaunch } from "@/lib/db/schema";
import { Badge } from "@/components/ui";
import { LicenseBadge } from "./license-badge";
import { FollowWriterButton } from "./follow-writer-button";
import { cn } from "@/lib/utils";

interface LaunchCardItem {
  launch: ScriptLaunch;
  stats: {
    viewsCount: number;
    likesCount: number;
    commentsCount: number;
    bookmarksCount: number;
  };
}

interface ProfileUserItem {
  id: string;
  displayName: string;
  handle: string | null;
  bio: string | null;
  avatarUrl: string | null;
  viewerFollowing: boolean;
}

export interface WriterProfileTabsProps {
  currentViewerId: string | null;
  launches: LaunchCardItem[];
  followers: ProfileUserItem[];
  following: ProfileUserItem[];
}

export function WriterProfileTabs({
  currentViewerId,
  launches,
  followers,
  following,
}: WriterProfileTabsProps) {
  const [tab, setTab] = React.useState<"stories" | "followers" | "following">(
    "stories",
  );

  return (
    <section className="mt-8">
      <div className="flex items-center gap-6 border-b border-border-subtle">
        {(
          [
            { id: "stories", label: `Stories (${launches.length})` },
            { id: "followers", label: `Followers (${followers.length})` },
            { id: "following", label: `Following (${following.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "-mb-px border-b-2 pb-3 text-sm font-medium transition-colors cursor-pointer",
              tab === item.id
                ? "border-accent-ink text-ink-primary"
                : "border-transparent text-ink-muted hover:text-ink-primary",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "stories" ? (
        launches.length === 0 ? (
          <p className="mt-6 text-sm text-ink-muted">
            No public stories published yet.
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {launches.map(({ launch, stats }) => (
              <Link
                key={launch.id}
                href={`/launch/${launch.slug}`}
                className="flex flex-col justify-between rounded-xl border border-border-subtle bg-elevated p-5 transition-colors hover:border-border-strong"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <LicenseBadge licenseType={launch.licenseType} />
                    {launch.genre ? (
                      <>
                        <span className="text-ink-muted">•</span>
                        <Badge>{launch.genre}</Badge>
                      </>
                    ) : null}
                  </div>
                  <h3 className="mt-2.5 font-serif text-xl text-ink-primary">
                    {launch.title}
                  </h3>
                  {launch.logline ? (
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-ink-secondary">
                      {launch.logline}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 flex items-center gap-4 border-t border-border-subtle pt-3 text-[11px] text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3 w-3" />
                    {stats.viewsCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-3 w-3" />
                    {stats.likesCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="h-3 w-3" />
                    {stats.commentsCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Bookmark className="h-3 w-3" />
                    {stats.bookmarksCount}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )
      ) : (
        <div className="mt-5 space-y-2.5">
          {(tab === "followers" ? followers : following).length === 0 ? (
            <p className="text-sm text-ink-muted">
              {tab === "followers"
                ? "No followers yet."
                : "Not following anyone yet."}
            </p>
          ) : (
            (tab === "followers" ? followers : following).map((person) => (
              <div
                key={person.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {person.avatarUrl ? (
                    <img
                      src={person.avatarUrl}
                      alt={person.displayName}
                      className="h-10 w-10 shrink-0 rounded-full border border-border-subtle object-cover"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface font-serif text-xs font-semibold text-ink-primary">
                      {person.displayName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    {person.handle ? (
                      <Link
                        href={`/@${person.handle}`}
                        className="block truncate text-sm font-medium text-ink-primary hover:text-accent-ink hover:underline"
                      >
                        {person.displayName}
                      </Link>
                    ) : (
                      <span className="block truncate text-sm font-medium text-ink-primary">
                        {person.displayName}
                      </span>
                    )}
                    {person.handle ? (
                      <span className="font-mono text-xs text-ink-muted">
                        @{person.handle}
                      </span>
                    ) : null}
                    {person.bio ? (
                      <p className="mt-0.5 truncate text-xs text-ink-secondary">
                        {person.bio}
                      </p>
                    ) : null}
                  </div>
                </div>

                {person.handle && currentViewerId !== person.id ? (
                  <FollowWriterButton
                    handle={person.handle}
                    initialFollowing={person.viewerFollowing}
                    initialFollowersCount={0}
                  />
                ) : null}
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
