"use client";

import * as React from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui";

export interface FollowWriterButtonProps {
  handle: string;
  initialFollowing: boolean;
  initialFollowersCount: number;
  size?: "sm" | "md";
  showCount?: boolean;
  onChanged?: (next: { following: boolean; followersCount: number }) => void;
}

export function FollowWriterButton({
  handle,
  initialFollowing,
  initialFollowersCount,
  size = "sm",
  showCount = false,
  onChanged,
}: FollowWriterButtonProps) {
  const [following, setFollowing] = React.useState(initialFollowing);
  const [followersCount, setFollowersCount] = React.useState(
    initialFollowersCount,
  );
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleToggle() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/users/${encodeURIComponent(handle)}/follow`,
        { method: "POST" },
      );
      if (res.status === 401) {
        setError("Sign in to follow writers");
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(body?.error || "Could not update follow");
        return;
      }
      const data = (await res.json()) as {
        following: boolean;
        followersCount: number;
      };
      setFollowing(data.following);
      setFollowersCount(data.followersCount);
      onChanged?.(data);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-end">
      <Button
        type="button"
        size={size}
        variant={following ? "secondary" : "primary"}
        disabled={busy}
        onClick={handleToggle}
      >
        {following ? (
          <>
            <UserCheck className="h-3.5 w-3.5" />
            <span>Following</span>
          </>
        ) : (
          <>
            <UserPlus className="h-3.5 w-3.5" />
            <span>Follow</span>
          </>
        )}
        {showCount ? (
          <span className="ml-1 font-mono text-[11px] opacity-80">
            {followersCount}
          </span>
        ) : null}
      </Button>
      {error ? (
        <span className="mt-1 text-[11px] text-status-danger">{error}</span>
      ) : null}
    </div>
  );
}
