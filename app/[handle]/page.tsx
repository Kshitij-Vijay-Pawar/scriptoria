import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicWriterProfile } from "@/lib/social/launch.service";
import { LicenseBadge } from "@/features/social/components/license-badge";
import { Skeleton } from "@/components/ui";

async function WriterProfileContent({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle: rawHandle } = await params;
  const decoded = decodeURIComponent(rawHandle);
  if (!decoded.startsWith("@")) {
    notFound();
  }
  const handle = decoded.slice(1);
  const data = await getPublicWriterProfile(handle);
  if (!data) notFound();

  const { writer, launches } = data;

  return (
    <div className="min-h-screen bg-canvas px-6 py-12 text-ink-primary">
      <div className="mx-auto max-w-4xl">
        <header className="border-b border-border-subtle pb-6">
          <h1 className="font-serif text-4xl">{writer.displayName}</h1>
          <p className="mt-1 font-mono text-xs text-ink-muted">
            @{writer.handle}
          </p>
          {writer.bio ? (
            <p className="mt-3 max-w-2xl text-sm text-ink-secondary">
              {writer.bio}
            </p>
          ) : null}
        </header>

        <section className="mt-8">
          <h2 className="font-serif text-2xl">Published Scripts</h2>
          {launches.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">
              No public script launches yet.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {launches.map((launch) => (
                <Link
                  key={launch.id}
                  href={`/launch/${launch.slug}`}
                  className="rounded-lg border border-border-subtle bg-elevated p-5 transition-colors hover:border-border-strong"
                >
                  <LicenseBadge licenseType={launch.licenseType} />
                  <h3 className="mt-3 font-serif text-xl">{launch.title}</h3>
                  {launch.logline ? (
                    <p className="mt-1.5 text-xs text-ink-secondary">
                      {launch.logline}
                    </p>
                  ) : null}
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function WriterProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto mt-12 h-64 max-w-4xl" />}>
      <WriterProfileContent params={params} />
    </Suspense>
  );
}
