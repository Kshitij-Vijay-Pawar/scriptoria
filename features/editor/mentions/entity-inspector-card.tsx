"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Film, MapPin, Package, User, X } from "lucide-react";
import type { MentionEntityType } from "@/lib/db/schema/mentions";
import type { EntityInspectorResult } from "@/lib/mentions/mentions.service";
import { Badge, Skeleton } from "@/components/ui";

export interface EntityInspectorCardProps {
  projectId: string;
  entityType: MentionEntityType;
  entityId: string;
  onClose: () => void;
  onJumpToScene?: (sceneId: string) => void;
}

export function EntityInspectorCard({
  projectId,
  entityType,
  entityId,
  onClose,
  onJumpToScene,
}: EntityInspectorCardProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["entity-inspector", projectId, entityType, entityId],
    queryFn: async (): Promise<EntityInspectorResult | null> => {
      const res = await fetch(
        `/api/projects/${projectId}/mentions/inspector?entityType=${encodeURIComponent(
          entityType,
        )}&entityId=${encodeURIComponent(entityId)}`,
      );
      if (!res.ok) return null;
      const body = (await res.json()) as { entity: EntityInspectorResult };
      return body.entity;
    },
  });

  return (
    <div className="z-50 w-80 rounded-lg border border-border-strong bg-elevated p-4 shadow-xl">
      <div className="flex items-start justify-between gap-2">
        {isLoading ? (
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-48" />
          </div>
        ) : data ? (
          <div className="flex items-center gap-3 min-w-0">
            {data.avatarUrl ? (
              <img
                src={data.avatarUrl}
                alt={data.name}
                className="h-10 w-10 shrink-0 rounded-full object-cover border border-border-subtle"
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface border border-border-subtle text-accent-ink">
                {data.entityType === "character" ? (
                  <User className="h-4 w-4" />
                ) : data.entityType === "location" ? (
                  <MapPin className="h-4 w-4" />
                ) : data.entityType === "prop" ? (
                  <Package className="h-4 w-4" />
                ) : (
                  <Film className="h-4 w-4" />
                )}
              </span>
            )}
            <div className="min-w-0">
              <h4 className="truncate font-serif text-base text-ink-primary">
                {data.name}
              </h4>
              <div className="mt-0.5 flex items-center gap-1.5">
                {data.badge ? <Badge>{data.badge}</Badge> : null}
                {data.subtitle ? (
                  <span className="truncate text-xs text-ink-muted">
                    {data.subtitle}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-ink-muted">Entity details unavailable.</p>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close entity inspector"
          className="rounded-sm p-1 text-ink-muted hover:bg-surface hover:text-ink-primary cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {data ? (
        <div className="mt-3 space-y-3">
          {data.description ? (
            <p className="line-clamp-3 text-xs leading-relaxed text-ink-secondary">
              {data.description}
            </p>
          ) : null}

          {data.aliases.length > 0 ? (
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                Aliases
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {data.aliases.map((alias) => (
                  <span
                    key={alias}
                    className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-[11px] text-ink-secondary"
                  >
                    {alias}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
              Scene Appearances ({data.appearances.length})
            </p>
            {data.appearances.length === 0 ? (
              <p className="mt-1 text-xs text-ink-muted">
                No indexed scene mentions yet.
              </p>
            ) : (
              <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto">
                {data.appearances.map((app) => (
                  <li key={app.sceneId}>
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToScene?.(app.sceneId);
                        onClose();
                      }}
                      className="w-full truncate rounded-sm px-2 py-1 text-left text-xs text-ink-secondary hover:bg-surface hover:text-ink-primary cursor-pointer"
                    >
                      {app.sceneNumber ? `${app.sceneNumber}. ` : ""}
                      {app.heading}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-border-subtle pt-2">
            <Link
              href={data.profileHref}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-ink hover:underline"
            >
              <span>Open in Story Bible</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
