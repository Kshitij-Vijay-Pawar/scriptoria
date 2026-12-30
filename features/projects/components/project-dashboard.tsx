"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Film, Mail, Plus, Search, Upload, X } from "lucide-react";
import type { Project } from "@/lib/db/schema";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import {
  useArchiveProject,
  useDeleteProject,
  useProjects,
} from "../hooks/use-projects";
import {
  CreateProjectModal,
  type CreateProjectMode,
} from "./create-project-modal";
import { ProjectCard } from "./project-card";

interface PendingInviteItem {
  id: string;
  inviteToken: string;
  projectId: string;
  projectTitle: string;
  role: "commenter" | "editor";
  inviterName: string;
  inviterEmail: string;
}

export function ProjectDashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [status, setStatus] = React.useState<"active" | "archived">("active");
  const [search, setSearch] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [createMode, setCreateMode] = React.useState<CreateProjectMode>("blank");

  const { data: pendingInvites = [] } = useQuery({
    queryKey: ["pending-invites"],
    queryFn: async (): Promise<PendingInviteItem[]> => {
      const res = await fetch("/api/invites");
      if (!res.ok) return [];
      const body = (await res.json()) as { invites: PendingInviteItem[] };
      return body.invites;
    },
  });

  const respondInviteMutation = useMutation({
    mutationFn: async ({
      token,
      action,
    }: {
      token: string;
      action: "accept" | "decline";
    }) => {
      const res = await fetch(`/api/invites/${encodeURIComponent(token)}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error("Failed to respond to invite");
      return (await res.json()) as {
        status: string;
        projectId: string;
        role: "commenter" | "editor";
      };
    },
    onSuccess: (data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["pending-invites"] });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      if (variables.action === "accept") {
        router.push(
          data.role === "commenter"
            ? `/studio/${data.projectId}/review`
            : `/studio/${data.projectId}/write`,
        );
      }
    },
  });

  function openProjectModal(mode: CreateProjectMode) {
    setCreateMode(mode);
    setCreateOpen(true);
  }

  const { data: projects, isLoading, error } = useProjects({
    status,
    search: search.trim() || undefined,
  });
  const archiveMutation = useArchiveProject();
  const deleteMutation = useDeleteProject();

  function handleToggleArchive(project: Project) {
    archiveMutation.mutate({
      projectId: project.id,
      status: project.status === "archived" ? "active" : "archived",
    });
  }

  function handleDelete(project: Project) {
    const confirmed = window.confirm(
      `Permanently delete "${project.title}"? This action cannot be undone.`,
    );
    if (!confirmed) return;
    deleteMutation.mutate(project.id);
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink-primary">
            Your Projects
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Private screenplay workspaces isolated to your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => openProjectModal("import")}
          >
            <Upload className="h-4 w-4" />
            Import JSON
          </Button>
          <Button onClick={() => openProjectModal("blank")}>
            <Plus className="h-4 w-4" />
            Blank Project
          </Button>
        </div>
      </div>

      {pendingInvites.length > 0 ? (
        <section className="mt-6 rounded-lg border border-accent-ink/30 bg-elevated p-4">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-accent-ink" />
            <h2 className="font-serif text-base text-ink-primary">
              Collaboration Invites ({pendingInvites.length})
            </h2>
          </div>
          <div className="mt-3 space-y-2">
            {pendingInvites.map((invite) => (
              <div
                key={invite.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-surface px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-sm text-ink-primary">
                      {invite.projectTitle}
                    </span>
                    <Badge variant={invite.role === "editor" ? "success" : "seal"}>
                      {invite.role === "editor"
                        ? "Read & Update"
                        : "Read Only (Can Leave Notes)"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Invited by {invite.inviterName} ({invite.inviterEmail})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={respondInviteMutation.isPending}
                    onClick={() =>
                      respondInviteMutation.mutate({
                        token: invite.inviteToken,
                        action: "decline",
                      })
                    }
                  >
                    <X className="h-3.5 w-3.5" />
                    Decline
                  </Button>
                  <Button
                    size="sm"
                    disabled={respondInviteMutation.isPending}
                    onClick={() =>
                      respondInviteMutation.mutate({
                        token: invite.inviteToken,
                        action: "accept",
                      })
                    }
                  >
                    <Check className="h-3.5 w-3.5" />
                    Accept Invite
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={status}
          onValueChange={(value) =>
            setStatus(value === "archived" ? "archived" : "active")
          }
        >
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="pl-8"
            aria-label="Search projects"
          />
        </div>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-border-subtle bg-elevated p-5"
              >
                <Skeleton className="h-5 w-24" />
                <Skeleton className="mt-3 h-6 w-3/4" />
                <Skeleton className="mt-2 h-12 w-full" />
                <Skeleton className="mt-5 h-8 w-24" />
              </div>
            ))}
          </div>
        ) : error ? (
          <EmptyState
            title="Could not load projects"
            description={error.message}
          />
        ) : !projects || projects.length === 0 ? (
          <EmptyState
            icon={<Film className="h-5 w-5" />}
            title={
              status === "archived"
                ? "No archived projects"
                : "Start your first screenplay"
            }
            description={
              status === "archived"
                ? "Projects you archive will appear here for safekeeping."
                : "Create a project to organize your script, characters, locations, and visual production."
            }
            action={
              status === "active" ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button onClick={() => openProjectModal("blank")}>
                    <Plus className="h-4 w-4" />
                    Blank Project
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => openProjectModal("import")}
                  >
                    <Upload className="h-4 w-4" />
                    Import JSON
                  </Button>
                </div>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onToggleArchive={handleToggleArchive}
                onDelete={handleDelete}
                isBusy={archiveMutation.isPending || deleteMutation.isPending}
              />
            ))}
          </div>
        )}
      </div>

      <CreateProjectModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        initialMode={createMode}
      />
    </div>
  );
}
