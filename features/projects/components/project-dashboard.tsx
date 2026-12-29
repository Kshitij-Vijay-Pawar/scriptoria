"use client";

import * as React from "react";
import { Film, Plus, Search } from "lucide-react";
import type { Project } from "@/lib/db/schema";
import {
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
import { CreateProjectModal } from "./create-project-modal";
import { ProjectCard } from "./project-card";

export function ProjectDashboard() {
  const [status, setStatus] = React.useState<"active" | "archived">("active");
  const [search, setSearch] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);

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

        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </div>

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
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Create Project
                </Button>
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

      <CreateProjectModal open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
