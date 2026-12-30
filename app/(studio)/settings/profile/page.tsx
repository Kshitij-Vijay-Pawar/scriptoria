"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Loader2, Users, XCircle } from "lucide-react";
import type { Profile } from "@/lib/db/schema";
import type { AvatarDisplayMode } from "@/lib/screenplay/types";
import { Button, Input, Skeleton, Textarea } from "@/components/ui";
import { FollowWriterButton } from "@/features/social/components/follow-writer-button";
import { useEditorStore } from "@/stores/use-editor-store";
import { cn } from "@/lib/utils";

interface FollowUser {
  id: string;
  displayName: string;
  handle: string | null;
  bio: string | null;
  avatarUrl: string | null;
}

function ProfileForm({ profile }: { profile: Profile }) {
  const queryClient = useQueryClient();
  const currentTheme = useEditorStore((state) => state.theme);
  const toggleTheme = useEditorStore((state) => state.toggleTheme);
  const avatarDisplayMode = useEditorStore((state) => state.avatarDisplayMode);
  const setAvatarDisplayMode = useEditorStore(
    (state) => state.setAvatarDisplayMode,
  );

  const [displayName, setDisplayName] = React.useState(profile.displayName);
  const [handle, setHandle] = React.useState(profile.handle ?? "");
  const [handleStatus, setHandleStatus] = React.useState<
    | { state: "idle" }
    | { state: "checking" }
    | { state: "available" }
    | { state: "unavailable"; reason: string }
  >({ state: "idle" });
  const [bio, setBio] = React.useState(profile.bio ?? "");

  React.useEffect(() => {
    const cleaned = handle.trim().replace(/^@/, "").toLowerCase();
    if (!cleaned || cleaned === (profile.handle ?? "")) {
      setHandleStatus({ state: "idle" });
      return;
    }
    if (cleaned.length < 3) {
      setHandleStatus({
        state: "unavailable",
        reason: "Username must be at least 3 characters.",
      });
      return;
    }
    setHandleStatus({ state: "checking" });
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/profile/check-username?username=${encodeURIComponent(cleaned)}`,
        );
        const data = (await res.json()) as {
          available: boolean;
          reason?: string;
        };
        if (data.available) {
          setHandleStatus({ state: "available" });
        } else {
          setHandleStatus({
            state: "unavailable",
            reason: data.reason || "Username is already taken.",
          });
        }
      } catch {
        setHandleStatus({ state: "idle" });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [handle, profile.handle]);
  const [websiteUrl, setWebsiteUrl] = React.useState(profile.websiteUrl ?? "");
  const [isPublic, setIsPublic] = React.useState(profile.isPublic);
  const [avatarUrl, setAvatarUrl] = React.useState(profile.avatarUrl ?? "");
  const [preferredTheme, setPreferredTheme] = React.useState<
    "ink-on-paper" | "darkroom"
  >(profile.preferredTheme);
  const [savedMessage, setSavedMessage] = React.useState<string | null>(null);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          handle: handle.trim().replace(/^@/, "").toLowerCase() || null,
          bio: bio.trim() || null,
          websiteUrl: websiteUrl.trim() || null,
          isPublic,
          avatarUrl: avatarUrl.trim() || null,
          preferredTheme,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
          issues?: Array<{ message?: string }>;
        };
        throw new Error(
          body.issues?.[0]?.message || body.error || "Failed to update profile",
        );
      }
      return (await res.json()) as { profile: Profile };
    },
    onSuccess: ({ profile: updated }) => {
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      const desiredStudioTheme =
        updated.preferredTheme === "darkroom" ? "darkroom" : "paper";
      if (currentTheme !== desiredStudioTheme) {
        toggleTheme();
      }
      setSavedMessage("Profile settings saved.");
    },
  });

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavedMessage(null);
    updateMutation.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="profile-email"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Email
          </label>
          <Input id="profile-email" value={profile.email} disabled />
        </div>

        <div>
          <label
            htmlFor="profile-display-name"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Display Name
          </label>
          <Input
            id="profile-display-name"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label
            htmlFor="profile-handle"
            className="block text-xs font-medium text-ink-secondary"
          >
            Unique Username (@handle)
          </label>
          {profile.handle ? (
            <Link
              href={`/@${profile.handle}`}
              className="inline-flex items-center gap-1 text-xs text-accent-ink hover:underline"
            >
              View /@{profile.handle}
              <ExternalLink className="h-3 w-3" />
            </Link>
          ) : null}
        </div>
        <div className="relative flex items-center">
          <span className="pointer-events-none absolute left-3 font-mono text-xs text-ink-muted">
            @
          </span>
          <Input
            id="profile-handle"
            value={handle}
            onChange={(e) => {
              const cleaned = e.target.value
                .toLowerCase()
                .replace(/[^a-z0-9_]/g, "");
              setHandle(cleaned);
              if (!profile.handle && cleaned.length >= 3 && !isPublic) {
                setIsPublic(true);
              }
            }}
            placeholder="your_username"
            className="pl-7 pr-8 font-mono text-sm"
            maxLength={30}
          />
          <span className="pointer-events-none absolute right-2.5 flex items-center">
            {handleStatus.state === "checking" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-ink-muted" />
            ) : handleStatus.state === "available" ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-status-success" />
            ) : handleStatus.state === "unavailable" ? (
              <XCircle className="h-3.5 w-3.5 text-status-danger" />
            ) : null}
          </span>
        </div>
        {handleStatus.state === "available" ? (
          <p className="mt-1 text-[11px] text-status-success">
            @{handle} is available
          </p>
        ) : handleStatus.state === "unavailable" ? (
          <p className="mt-1 text-[11px] text-status-danger">
            {handleStatus.reason}
          </p>
        ) : (
          <p className="mt-1 text-[11px] text-ink-muted">
            3–30 characters (letters, numbers, underscores). Must be unique so
            readers can find you by @username.
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="profile-bio"
          className="mb-1.5 block text-xs font-medium text-ink-secondary"
        >
          Writer Bio
        </label>
        <Textarea
          id="profile-bio"
          rows={3}
          maxLength={300}
          placeholder="Screenwriter crafting sci-fi thrillers and character dramas..."
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="profile-website"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Website (optional)
          </label>
          <Input
            id="profile-website"
            type="url"
            placeholder="https://..."
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="profile-avatar-url"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Avatar URL (optional)
          </label>
          <Input
            id="profile-avatar-url"
            type="url"
            placeholder="https://..."
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
          />
        </div>
      </div>

      <label className="flex items-start gap-2.5 rounded-md border border-border-subtle bg-surface/60 p-3 text-xs cursor-pointer">
        <input
          type="checkbox"
          checked={isPublic}
          onChange={(e) => setIsPublic(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-accent-ink"
        />
        <span>
          <strong className="block text-ink-primary">
            Public Writer Profile
          </strong>
          <span className="text-ink-secondary">
            Allow readers and other writers to discover your profile by
            @username, follow you, and read your published scripts.
          </span>
        </span>
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="profile-theme"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Default Studio Theme
          </label>
          <select
            id="profile-theme"
            value={preferredTheme}
            onChange={(e) =>
              setPreferredTheme(
                e.target.value === "darkroom" ? "darkroom" : "ink-on-paper",
              )
            }
            className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 py-1.5 text-sm text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <option value="ink-on-paper">Ink on Paper (Light)</option>
            <option value="darkroom">Darkroom (Warm Obsidian)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="profile-avatar-display"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Editor Character Avatars
          </label>
          <select
            id="profile-avatar-display"
            value={avatarDisplayMode}
            onChange={(e) =>
              setAvatarDisplayMode(e.target.value as AvatarDisplayMode)
            }
            className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 py-1.5 text-sm text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <option value="inline">Inline mentions &amp; cues</option>
            <option value="cues">Beside character cues only</option>
            <option value="hover-only">Hover card only</option>
            <option value="hidden">Hidden in editor</option>
          </select>
        </div>
      </div>

      {updateMutation.error ? (
        <p className="text-xs text-status-danger">
          {updateMutation.error.message}
        </p>
      ) : null}

      {savedMessage ? (
        <p className="text-xs text-status-success">{savedMessage}</p>
      ) : null}

      <Button
        type="submit"
        disabled={
          updateMutation.isPending ||
          handleStatus.state === "unavailable" ||
          handleStatus.state === "checking"
        }
      >
        {updateMutation.isPending ? "Saving..." : "Save Changes"}
      </Button>
    </form>
  );
}

export default function ProfileSettingsPage() {
  const queryClient = useQueryClient();
  const [socialTab, setSocialTab] = React.useState<"followers" | "following">(
    "followers",
  );

  const { data, isLoading } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await fetch("/api/profile");
      if (!res.ok) throw new Error("Failed to load profile");
      return (await res.json()) as {
        profile: Profile;
        followers: FollowUser[];
        following: FollowUser[];
      };
    },
  });

  const profile = data?.profile;
  const followers = data?.followers ?? [];
  const following = data?.following ?? [];
  const followingIdSet = React.useMemo(
    () => new Set(following.map((u) => u.id)),
    [following],
  );
  const activeList = socialTab === "followers" ? followers : following;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl text-ink-primary">
            Profile Settings
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage your unique @username, public writer profile, and followers.
          </p>
        </div>
        {profile?.handle ? (
          <Link
            href={`/@${profile.handle}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-ink hover:underline"
          >
            Open Public Profile
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>

      {/* Followers & Following Overview */}
      {!isLoading && profile ? (
        <section className="rounded-lg border border-border-subtle bg-elevated p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-accent-ink" />
              <h2 className="font-serif text-lg text-ink-primary">
                Your Network
              </h2>
            </div>

            <div className="flex items-center gap-1 rounded-md border border-border-subtle bg-surface p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSocialTab("followers")}
                className={cn(
                  "rounded-xs px-3 py-1 font-medium transition-colors cursor-pointer",
                  socialTab === "followers"
                    ? "bg-elevated text-ink-primary shadow-2xs"
                    : "text-ink-secondary hover:text-ink-primary",
                )}
              >
                Followers ({followers.length})
              </button>
              <button
                type="button"
                onClick={() => setSocialTab("following")}
                className={cn(
                  "rounded-xs px-3 py-1 font-medium transition-colors cursor-pointer",
                  socialTab === "following"
                    ? "bg-elevated text-ink-primary shadow-2xs"
                    : "text-ink-secondary hover:text-ink-primary",
                )}
              >
                Following ({following.length})
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {activeList.length === 0 ? (
              <p className="text-xs text-ink-muted">
                {socialTab === "followers"
                  ? "No followers yet. Set your @username and publish a story to grow your readers."
                  : "You are not following any writers yet. Explore the Reader Feed to discover writers."}
              </p>
            ) : (
              activeList.map((person) => (
                <div
                  key={person.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-surface px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-elevated font-serif text-xs font-semibold text-ink-primary">
                      {person.displayName.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      {person.handle ? (
                        <Link
                          href={`/@${person.handle}`}
                          className="block truncate text-xs font-medium text-ink-primary hover:text-accent-ink hover:underline"
                        >
                          {person.displayName}
                        </Link>
                      ) : (
                        <span className="block truncate text-xs font-medium text-ink-primary">
                          {person.displayName}
                        </span>
                      )}
                      {person.handle ? (
                        <span className="font-mono text-[11px] text-ink-muted">
                          @{person.handle}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {person.handle ? (
                    <FollowWriterButton
                      handle={person.handle}
                      initialFollowing={followingIdSet.has(person.id)}
                      initialFollowersCount={0}
                      onChanged={() => {
                        void queryClient.invalidateQueries({
                          queryKey: ["profile"],
                        });
                      }}
                    />
                  ) : null}
                </div>
              ))
            )}
          </div>
        </section>
      ) : null}

      <div className="rounded-lg border border-border-subtle bg-elevated p-6">
        {isLoading || !profile ? (
          <div className="space-y-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-40" />
          </div>
        ) : (
          <ProfileForm key={profile.id} profile={profile} />
        )}
      </div>
    </div>
  );
}
