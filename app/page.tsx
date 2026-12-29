import Link from "next/link";
import { ArrowRight, BookOpen, Feather, Film, ShieldCheck } from "lucide-react";
import { Badge, buttonVariants } from "@/components/ui";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
      <header className="border-b border-border-subtle bg-elevated/80 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border-subtle bg-surface text-accent-ink">
              <Feather className="h-4 w-4" />
            </span>
            <span className="font-serif text-xl tracking-tight">Scriptoria</span>
          </Link>

          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
            >
              Open Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-20 text-center">
        <Badge variant="seal" className="mb-6">
          Private-First Screenwriting Studio
        </Badge>
        <h1 className="max-w-3xl font-serif text-5xl leading-tight tracking-tight text-ink-primary sm:text-6xl">
          From imagination to cinema.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
          Write industry-standard screenplays in an archival Ink-on-Paper studio
          backed by your Story Bible, visual production assets, and persistent
          AI memory.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/studio"
            className={cn(buttonVariants({ variant: "primary", size: "lg" }))}
          >
            Enter Studio
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/register"
            className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
          >
            Create Private Account
          </Link>
        </div>

        <div className="mt-16 grid w-full grid-cols-1 gap-4 text-left sm:grid-cols-3">
          <div className="rounded-lg border border-border-subtle bg-elevated p-5">
            <Film className="h-5 w-5 text-accent-ink" />
            <h2 className="mt-3 font-serif text-lg">Screenplay Engine</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              Courier Prime 12pt formatting, keyboard-first scene cycling,
              conflict-safe autosave, and print-ready PDF export.
            </p>
          </div>
          <div className="rounded-lg border border-border-subtle bg-elevated p-5">
            <BookOpen className="h-5 w-5 text-accent-ink" />
            <h2 className="mt-3 font-serif text-lg">Story Bible &amp; Visuals</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              Characters, relationships, locations, moodboards, and storyboards
              linked directly to your scenes.
            </p>
          </div>
          <div className="rounded-lg border border-border-subtle bg-elevated p-5">
            <ShieldCheck className="h-5 w-5 text-accent-ink" />
            <h2 className="mt-3 font-serif text-lg">Private by Default</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              Strict per-writer isolation and human-approved canonical AI memory
              so your story stays yours.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
