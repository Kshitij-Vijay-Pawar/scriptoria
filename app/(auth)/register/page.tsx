"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Loader2, XCircle } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Button, Input } from "@/components/ui";

type UsernameStatus =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "available"; normalized: string }
  | { state: "unavailable"; reason: string };

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [usernameStatus, setUsernameStatus] = React.useState<UsernameStatus>({
    state: "idle",
  });
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);

  React.useEffect(() => {
    const cleaned = username.trim().replace(/^@/, "").toLowerCase();
    if (!cleaned) {
      setUsernameStatus({ state: "idle" });
      return;
    }
    if (cleaned.length < 3) {
      setUsernameStatus({
        state: "unavailable",
        reason: "Username must be at least 3 characters.",
      });
      return;
    }

    setUsernameStatus({ state: "checking" });
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/profile/check-username?username=${encodeURIComponent(cleaned)}`,
        );
        const data = (await res.json()) as {
          available: boolean;
          normalized: string;
          reason?: string;
        };
        if (data.available) {
          setUsernameStatus({
            state: "available",
            normalized: data.normalized,
          });
        } else {
          setUsernameStatus({
            state: "unavailable",
            reason: data.reason || "Username is already taken.",
          });
        }
      } catch {
        setUsernameStatus({ state: "idle" });
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [username]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const cleanedUsername = username.trim().replace(/^@/, "").toLowerCase();
    if (cleanedUsername.length < 3) {
      setError("Please choose a unique username (at least 3 characters).");
      return;
    }
    if (usernameStatus.state === "unavailable") {
      setError(usernameStatus.reason);
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setIsPending(true);

    try {
      // Double-check uniqueness right before creating the account
      const checkRes = await fetch(
        `/api/profile/check-username?username=${encodeURIComponent(cleanedUsername)}`,
      );
      const checkData = (await checkRes.json()) as {
        available: boolean;
        reason?: string;
      };
      if (!checkData.available) {
        setError(checkData.reason || "That username is already taken.");
        return;
      }

      const result = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });

      if (result.error) {
        setError(result.error.message || "Could not create account.");
        return;
      }

      // Save chosen unique username to profile immediately
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: name.trim(),
          handle: cleanedUsername,
          isPublic: true,
        }),
      });

      router.push("/studio");
      router.refresh();
    } catch {
      setError("Unable to create account right now. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div>
      <h1 className="font-serif text-2xl text-ink-primary">
        Create your studio
      </h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Start writing in a private, distraction-free screenplay workspace.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="name"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Display name
          </label>
          <Input
            id="name"
            type="text"
            autoComplete="name"
            required
            placeholder="Alex Rivera"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="username"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Username (unique)
          </label>
          <div className="relative flex items-center">
            <span className="pointer-events-none absolute left-3 font-mono text-xs text-ink-muted">
              @
            </span>
            <Input
              id="username"
              type="text"
              autoComplete="username"
              required
              minLength={3}
              maxLength={30}
              placeholder="alex_rivera"
              className="pl-7 pr-8 font-mono text-sm"
              value={username}
              onChange={(e) =>
                setUsername(
                  e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""),
                )
              }
            />
            <span className="pointer-events-none absolute right-2.5 flex items-center">
              {usernameStatus.state === "checking" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-ink-muted" />
              ) : usernameStatus.state === "available" ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-status-success" />
              ) : usernameStatus.state === "unavailable" ? (
                <XCircle className="h-3.5 w-3.5 text-status-danger" />
              ) : null}
            </span>
          </div>
          {usernameStatus.state === "available" ? (
            <p className="mt-1 text-[11px] text-status-success">
              @{usernameStatus.normalized} is available
            </p>
          ) : usernameStatus.state === "unavailable" ? (
            <p className="mt-1 text-[11px] text-status-danger">
              {usernameStatus.reason}
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-ink-muted">
              3–30 characters: letters, numbers, and underscores only.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Email
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder="writer@studio.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Password
          </label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="At least 8 characters"
              className="pr-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-ink-tertiary transition-colors hover:text-ink-primary focus:outline-none"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-md border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-xs text-status-danger"
          >
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          className="w-full"
          disabled={
            isPending ||
            usernameStatus.state === "unavailable" ||
            usernameStatus.state === "checking"
          }
        >
          {isPending ? "Creating account..." : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-ink-secondary">
        Already have an account?{" "}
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
