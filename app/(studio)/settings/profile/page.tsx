"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Profile } from "@/lib/db/schema";
import type { AvatarDisplayMode } from "@/lib/screenplay/types";
import { Button, Input, Skeleton } from "@/components/ui";
import { useEditorStore } from "@/stores/use-editor-store";

function ProfileForm({ profile }: { profile: Profile }) {
  const queryClient = useQueryClient();
  const currentTheme = useEditorStore((state) => state.theme);
  const toggleTheme = useEditorStore((state) => state.toggleTheme);
  const avatarDisplayMode = useEditorStore((state) => state.avatarDisplayMode);
  const setAvatarDisplayMode = useEditorStore(
    (state) => state.setAvatarDisplayMode,
  );

  const [displayName, setDisplayName] = React.useState(profile.displayName);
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
          avatarUrl: avatarUrl.trim() || null,
          preferredTheme,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Failed to update profile");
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
      setSavedMessage("Profile preferences saved.");
    },
  });

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavedMessage(null);
    updateMutation.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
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
          Writing Studio — Character &amp; Location Avatars
        </label>
        <select
          id="profile-avatar-display"
          value={avatarDisplayMode}
          onChange={(e) =>
            setAvatarDisplayMode(e.target.value as AvatarDisplayMode)
          }
          className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 py-1.5 text-sm text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <option value="inline">Inline mentions, character cues &amp; headings (Circular)</option>
          <option value="cues">Beside character cues &amp; scene headings only</option>
          <option value="hover-only">Hover inspector card only</option>
          <option value="hidden">Hidden in Writing Studio</option>
        </select>
      </div>

      {updateMutation.error ? (
        <p className="text-xs text-status-danger">
          {updateMutation.error.message}
        </p>
      ) : null}

      {savedMessage ? (
        <p className="text-xs text-status-success">{savedMessage}</p>
      ) : null}

      <Button type="submit" disabled={updateMutation.isPending}>
        {updateMutation.isPending ? "Saving..." : "Save Changes"}
      </Button>
    </form>
  );
}

export default function ProfileSettingsPage() {
  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await fetch("/api/profile");
      if (!res.ok) throw new Error("Failed to load profile");
      const body = (await res.json()) as { profile: Profile };
      return body.profile;
    },
  });

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-serif text-3xl text-ink-primary">Profile Settings</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Manage your writer identity and default studio theme.
      </p>

      <div className="mt-6 rounded-lg border border-border-subtle bg-elevated p-6">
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
