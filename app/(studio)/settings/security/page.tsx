"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Badge, Button } from "@/components/ui";

export default function SecuritySettingsPage() {
  const router = useRouter();
  const session = authClient.useSession();
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);

  async function handleSignOut() {
    setIsPending(true);
    try {
      await authClient.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  async function handleRevokeOtherSessions() {
    setIsPending(true);
    setStatusMessage(null);
    try {
      const result = await authClient.revokeOtherSessions();
      if (result.error) {
        setStatusMessage(
          result.error.message || "Could not revoke other sessions.",
        );
      } else {
        setStatusMessage("Signed out of all other devices.");
      }
    } catch {
      setStatusMessage("Could not revoke other sessions.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-serif text-3xl text-ink-primary">
        Security &amp; Sessions
      </h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Manage your active authentication session powered by Neon Auth.
      </p>

      <div className="mt-6 space-y-4">
        <section className="rounded-lg border border-border-subtle bg-elevated p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-md border border-border-subtle bg-surface text-status-success">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-medium text-ink-primary">
                  Current Session
                </h2>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Signed in as{" "}
                  <span className="font-medium text-ink-primary">
                    {session.data?.user?.email ?? "Authenticated writer"}
                  </span>
                </p>
              </div>
            </div>
            <Badge variant="success">Active</Badge>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border-subtle pt-4">
            <Button
              variant="secondary"
              size="sm"
              disabled={isPending}
              onClick={handleRevokeOtherSessions}
            >
              Sign out other devices
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={isPending}
              onClick={handleSignOut}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>

          {statusMessage ? (
            <p className="mt-3 text-xs text-ink-secondary">{statusMessage}</p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
