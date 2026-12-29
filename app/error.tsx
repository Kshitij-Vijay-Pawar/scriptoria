"use client";

import { Button } from "@/components/ui";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center text-ink-primary">
      <h1 className="font-serif text-3xl">Something went wrong</h1>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">
        An unexpected error occurred. Your local screenplay drafts remain safely
        buffered in your browser.
      </p>
      <Button className="mt-6" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
