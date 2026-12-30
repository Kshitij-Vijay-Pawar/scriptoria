"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Button, Input } from "@/components/ui";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const urlError = searchParams.get("error");

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError("Reset token is missing or expired. Request a new reset link.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsPending(true);
    try {
      const result = await authClient.resetPassword({
        newPassword,
        token,
      });

      if (result.error) {
        setError(
          result.error.message ||
            "Reset link is invalid or expired. Please request a new one.",
        );
        return;
      }

      setDone(true);
      setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch {
      setError("Unable to reset password right now. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div>
      <h1 className="font-serif text-2xl text-ink-primary">Reset password</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Choose a new password for your Scriptoria account.
      </p>

      {done ? (
        <div className="mt-6 rounded-md border border-status-success/30 bg-status-success/10 p-4 text-xs text-ink-primary">
          <div className="flex items-center gap-2 font-medium text-status-success">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Password updated</span>
          </div>
          <p className="mt-1.5 text-ink-secondary">
            Your password has been reset. Redirecting you to sign in...
          </p>
        </div>
      ) : !token || urlError ? (
        <div className="mt-6 rounded-md border border-status-danger/30 bg-status-danger/10 p-4 text-xs text-status-danger">
          <p>
            {urlError === "INVALID_TOKEN"
              ? "This password reset link is invalid, expired, or has already been used."
              : "This password reset link is missing a valid token or has expired."}
          </p>
          <Link
            href="/forgot-password"
            className="mt-3 inline-block font-medium text-accent-ink hover:underline"
          >
            Request a new reset link →
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="new-password"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              New password
            </label>
            <div className="relative">
              <Input
                id="new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="At least 8 characters"
                className="pr-10"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-ink-muted hover:text-ink-primary"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Confirm new password
            </label>
            <Input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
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
            {isPending ? "Updating password..." : "Update password"}
          </Button>
        </form>
      )}

      <p className="mt-6 text-center text-xs text-ink-secondary">
        <Link
          href="/login"
          className="font-medium text-accent-ink hover:underline"
        >
          ← Back to Sign in
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <div className="text-xs text-ink-muted">Loading reset form...</div>
      }
    >
      <ResetPasswordForm />
    </React.Suspense>
  );
}
