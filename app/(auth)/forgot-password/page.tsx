"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Button, Input } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsPending(true);

    try {
      const appOrigin = (
        process.env.NEXT_PUBLIC_APP_URL || window.location.origin
      ).replace(/\/$/, "");
      const redirectTo = `${appOrigin}/reset-password`;
      const result = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo,
      });

      if (result.error) {
        setError(
          result.error.message ||
            "Could not send reset email. Please try again.",
        );
        return;
      }

      setSent(true);
    } catch {
      setError("Unable to send reset email right now. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div>
      <h1 className="font-serif text-2xl text-ink-primary">Forgot password</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Enter your account email and we&apos;ll send you a link to reset your
        password.
      </p>

      {sent ? (
        <div className="mt-6 rounded-md border border-status-success/30 bg-status-success/10 p-4 text-xs text-ink-primary">
          <div className="flex items-center gap-2 font-medium text-status-success">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Reset link sent</span>
          </div>
          <p className="mt-1.5 text-ink-secondary">
            If an account exists for <strong>{email.trim()}</strong>, you&apos;ll
            receive an email shortly with a link to choose a new password.
          </p>
          <div className="mt-4">
            <Link
              href="/login"
              className="font-medium text-accent-ink hover:underline"
            >
              ← Back to Sign in
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Email
            </label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              placeholder="writer@studio.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-xs text-status-danger"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Sending link..." : "Send reset link"}
          </Button>
        </form>
      )}

      <p className="mt-6 text-center text-xs text-ink-secondary">
        Remember your password?{" "}
        <Link
          href="/login"
          className="font-medium text-accent-ink hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
