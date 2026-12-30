"use client";

import Link from "next/link";
import { Archive, ArchiveRestore, ArrowUpRight, BookOpen, Settings, Trash2 } from "lucide-react";
import type { Project, ProjectAccessRole } from "@/lib/db/schema";
import { Badge, Button, buttonVariants } from "@/components/ui";
import { cn } from "@/lib/utils";

const FORMAT_LABELS: Record<Project["format"], string> = {
  feature: "Feature",
  short: "Short",
  series: "Series",
  pilot: "Pilot",
};

export interface ProjectCardProps {
  project: Project & { accessRole?: ProjectAccessRole };
  onToggleArchive: (project: Project) => void;
  onDelete: (project: Project) => void;
  isBusy?: boolean;
}

export function ProjectCard({
  project,
  onToggleArchive,
  onDelete,
  isBusy,
}: ProjectCardProps) {
  const role: ProjectAccessRole = project.accessRole ?? "owner";
  const isOwner = role === "owner";
  const isReadOnly = role === "commenter";
  const openHref = isReadOnly
    ? `/studio/${project.id}/review`
    : `/studio/${project.id}/write`;

  const updatedLabel = new Date(project.updatedAt).toLocaleDateString(
    undefined,
    { month: "short", day: "numeric", year: "numeric" },
  );

  return (
    <article className="flex flex-col justify-between rounded-lg border border-border-subtle bg-elevated p-5 transition-colors hover:border-border-strong">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="ink">{FORMAT_LABELS[project.format]}</Badge>
            {project.genre ? <Badge>{project.genre}</Badge> : null}
            {!isOwner ? (
              <Badge variant={isReadOnly ? "seal" : "success"}>
                {isReadOnly ? "Shared • Read Only" : "Shared • Read & Update"}
              </Badge>
            ) : null}
          </div>
          <span className="text-[11px] text-ink-muted">{updatedLabel}</span>
        </div>

        <h3 className="mt-3 font-serif text-xl text-ink-primary">
          {project.title}
        </h3>

        {project.logline ? (
          <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-ink-secondary">
            {project.logline}
          </p>
        ) : (
          <p className="mt-1.5 text-xs italic text-ink-muted">
            No logline added yet.
          </p>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-border-subtle pt-3.5">
        <Link
          href={openHref}
          className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
        >
          {isReadOnly ? (
            <>
              <BookOpen className="h-3.5 w-3.5" />
              Read &amp; Notes
            </>
          ) : (
            <>
              Open
              <ArrowUpRight className="h-3.5 w-3.5" />
            </>
          )}
        </Link>

        <div className="flex items-center gap-1">
          <Link
            href={`/studio/${project.id}/settings`}
            title="Story settings"
            aria-label="Story settings"
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
          >
            <Settings className="h-4 w-4" />
          </Link>
          {isOwner ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                disabled={isBusy}
                onClick={() => onToggleArchive(project)}
                title={
                  project.status === "archived"
                    ? "Restore project"
                    : "Archive project"
                }
                aria-label={
                  project.status === "archived"
                    ? "Restore project"
                    : "Archive project"
                }
              >
                {project.status === "archived" ? (
                  <ArchiveRestore className="h-4 w-4" />
                ) : (
                  <Archive className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                disabled={isBusy}
                onClick={() => onDelete(project)}
                title="Delete project"
                aria-label="Delete project"
                className="hover:text-status-danger"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </article>
  );
}
