"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Mail, X } from "lucide-react";
import { Badge, Button, EmptyState, Skeleton } from "@/components/ui";

interface PendingInvite {
  id: string;
  inviteToken: string;
  projectId: string;
  projectTitle: string;
  role: "commenter" | "editor";
  inviterName: string;
  inviterEmail: string;
}

export default function StudioInvitesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const tokenFromUrl = searchParams.get("token");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const { data: invites = [], isLoading } = useQuery({
    queryKey: ["pending-invites"],
    queryFn: async (): Promise<PendingInvite[]> => {
      const res = await fetch("/api/invites");
      if (!res.ok) return [];
      const body = (await res.json()) as { invites: PendingInvite[] };
      return body.invites;
    },
  });

  const respondMutation = useMutation({
    mutationFn: async ({
      token,
      action,
    }: {
      token: string;
      action: "accept" | "decline";
    }) => {
      const res = await fetch(`/api/invites/${encodeURIComponent(token)}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Could not process invite");
      }
      return (await res.json()) as {
        status: string;
        projectId: string;
        role: "commenter" | "editor";
      };
    },
    onSuccess: (data, vars) => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ["pending-invites"] });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      if (vars.action === "accept") {
        router.push(
          data.role === "commenter"
            ? `/studio/${data.projectId}/review`
            : `/studio/${data.projectId}/write`,
        );
      }
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : "Action failed");
    },
  });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink-primary">
            Collaboration Invites
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Accept or decline invitations to collaborate on stories.
          </p>
        </div>
        <Link href="/studio" className="text-xs text-accent-ink hover:underline">
          ← Back to Studio
        </Link>
      </div>

      {errorMsg ? (
        <div className="rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-2.5 text-xs text-status-danger">
          {errorMsg}
        </div>
      ) : null}

      {tokenFromUrl ? (
        <div className="rounded-lg border border-accent-ink/40 bg-elevated p-5">
          <p className="text-sm font-medium text-ink-primary">
            You opened an invitation link
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Accept to join this story workspace immediately.
          </p>
          <div className="mt-4 flex gap-2">
            <Button
              size="sm"
              disabled={respondMutation.isPending}
              onClick={() =>
                respondMutation.mutate({ token: tokenFromUrl, action: "accept" })
              }
            >
              <Check className="h-3.5 w-3.5" />
              Accept Invite
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={respondMutation.isPending}
              onClick={() =>
                respondMutation.mutate({ token: tokenFromUrl, action: "decline" })
              }
            >
              <X className="h-3.5 w-3.5" />
              Decline
            </Button>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : invites.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-5 w-5" />}
          title="No pending invites"
          description="When a story owner invites your email, it will appear here and on your Studio home page."
        />
      ) : (
        <div className="space-y-3">
          {invites.map((invite) => (
            <div
              key={invite.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-elevated p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-serif text-lg text-ink-primary">
                    {invite.projectTitle}
                  </span>
                  <Badge variant={invite.role === "editor" ? "success" : "seal"}>
                    {invite.role === "editor"
                      ? "Read & Update"
                      : "Read Only (Notes)"}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-ink-muted">
                  From {invite.inviterName} ({invite.inviterEmail})
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={respondMutation.isPending}
                  onClick={() =>
                    respondMutation.mutate({
                      token: invite.inviteToken,
                      action: "decline",
                    })
                  }
                >
                  Decline
                </Button>
                <Button
                  size="sm"
                  disabled={respondMutation.isPending}
                  onClick={() =>
                    respondMutation.mutate({
                      token: invite.inviteToken,
                      action: "accept",
                    })
                  }
                >
                  Accept
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
