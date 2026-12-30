"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Project, ProjectAccessRole } from "@/lib/db/schema";
import type {
  CreateProjectInput,
  UpdateProjectInput,
} from "@/lib/validators/project";

export type ProjectListItem = Project & {
  accessRole?: ProjectAccessRole;
};

export interface ProjectListFilters {
  search?: string;
  status?: "active" | "archived";
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Request failed (${res.status})`);
  }

  return res.json() as Promise<T>;
}

export function useProjects(filters: ProjectListFilters = {}) {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.status) params.set("status", filters.status);
  const qs = params.toString();

  return useQuery({
    queryKey: ["projects", filters],
    queryFn: async () => {
      const data = await fetchJson<{ projects: ProjectListItem[] }>(
        `/api/projects${qs ? `?${qs}` : ""}`,
      );
      return data.projects;
    },
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateProjectInput) => {
      const data = await fetchJson<{ project: Project }>("/api/projects", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return data.project;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useArchiveProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      projectId,
      status,
    }: {
      projectId: string;
      status: "active" | "archived";
    }) => {
      const payload: UpdateProjectInput = { status };
      const data = await fetchJson<{ project: Project }>(
        `/api/projects/${projectId}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
      );
      return data.project;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (projectId: string) => {
      await fetchJson<{ deleted: boolean }>(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useImportProjectJson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (archive: unknown) => {
      const data = await fetchJson<{
        project: { projectId: string; title: string };
      }>("/api/projects/restore", {
        method: "POST",
        body: JSON.stringify(archive),
      });
      return data.project;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}
