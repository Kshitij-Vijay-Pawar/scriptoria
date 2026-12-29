import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLaunchBySlug } from "@/lib/social/launch.service";
import { LicenseBadge } from "@/features/social/components/license-badge";
import { Skeleton } from "@/components/ui";

async function LaunchReader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getLaunchBySlug(slug);
  if (!data) notFound();

  const { launch, authorName } = data;
  const snapshot = launch.publishedSnapshotJson;

  return (
    <div className="min-h-screen bg-canvas px-6 py-10 text-ink-primary">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-6">
          <div>
            <div className="flex items-center gap-2">
              <LicenseBadge licenseType={launch.licenseType} />
              {launch.genre ? (
                <span className="text-xs text-ink-muted">{launch.genre}</span>
              ) : null}
            </div>
            <h1 className="mt-3 font-serif text-4xl">{launch.title}</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Written by {authorName}
            </p>
            {launch.logline ? (
              <p className="mt-3 max-w-2xl text-sm text-ink-secondary">
                {launch.logline}
              </p>
            ) : null}
          </div>
          <Link href="/feed" className="text-xs font-medium text-accent-ink hover:underline">
            ← Back to Feed
          </Link>
        </div>

        <article className="screenplay-sheet mx-auto rounded-xs">
          {snapshot.scenes.map((scene, idx) => (
            <div key={idx} className="mb-6">
              {scene.lines.map((line, lIdx) => (
                <p
                  key={lIdx}
                  className={
                    line.type === "sceneHeading"
                      ? "sp-scene-heading"
                      : line.type === "character"
                        ? "sp-character"
                        : line.type === "dialogue"
                          ? "sp-dialogue"
                          : line.type === "parenthetical"
                            ? "sp-parenthetical"
                            : line.type === "transition"
                              ? "sp-transition"
                              : "sp-action"
                  }
                >
                  {line.text}
                </p>
              ))}
            </div>
          ))}
        </article>
      </div>
    </div>
  );
}

export default function LaunchPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto mt-12 h-96 max-w-4xl" />}>
      <LaunchReader params={params} />
    </Suspense>
  );
}
