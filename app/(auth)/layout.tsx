import Link from "next/link";
import { Feather } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <Link
        href="/"
        className="mb-8 flex items-center gap-2.5 text-ink-primary transition-opacity hover:opacity-80"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-md border border-border-subtle bg-elevated text-accent-ink shadow-xs">
          <Feather className="h-4 w-4" />
        </span>
        <span className="font-serif text-2xl tracking-tight">Scriptoria</span>
      </Link>
      <div className="w-full max-w-md rounded-lg border border-border-subtle bg-elevated p-8 shadow-sm">
        {children}
      </div>
      <p className="mt-6 text-xs text-ink-muted">
        Private-first screenwriting &amp; pre-production studio
      </p>
    </div>
  );
}
