"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FileJson,
  FileText,
  Globe,
  Lock,
  Mail,
  Save,
  Settings,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  CollaboratorRole,
  Project,
  ProjectAccessRole,
  Script,
  ScriptLaunch,
} from "@/lib/db/schema";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { cn } from "@/lib/utils";

type PublishVisibility = "private" | "read_only" | "free_to_film";

const PUBLISH_OPTIONS: Array<{
  value: PublishVisibility;
  title: string;
  description: string;
  icon: typeof Lock;
}> = [
  {
    value: "private",
    title: "Private (Writers Only)",
    description:
      "Cannot be read publicly. Private only for writers working on the script.",
    icon: Lock,
  },
  {
    value: "read_only",
    title: "Public — Read Only",
    description:
      "Can be read publicly in the feed, but others cannot use it for making stories.",
    icon: BookOpen,
  },
  {
    value: "free_to_film",
    title: "Public — Free to Make Stories",
    description:
      "Can be read publicly and anyone can use it completely free to make stories.",
    icon: Sparkles,
  },
];

export interface StorySettingsPageProps {
  projectId: string;
}

export function StorySettingsPage({ projectId }: StorySettingsPageProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [savedStoryFlash, setSavedStoryFlash] = React.useState(false);
  const [savedScriptFlash, setSavedScriptFlash] = React.useState(false);
  const [savedPublishFlash, setSavedPublishFlash] = React.useState(false);
  const [exportingJson, setExportingJson] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] =
    React.useState<CollaboratorRole>("commenter");
  const [copiedInviteId, setCopiedInviteId] = React.useState<string | null>(
    null,
  );

  const {
    data: projectData,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["project", projectId],
    queryFn: async (): Promise<{
      project: Project;
      role: ProjectAccessRole;
    }> => {
      const res = await fetch(`/api/projects/${projectId}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Failed to load story settings");
      }
      const data = (await res.json()) as {
        project: Project;
        role?: ProjectAccessRole;
      };
      return { project: data.project, role: data.role ?? "owner" };
    },
  });

  const project = projectData?.project;
  const accessRole: ProjectAccessRole = projectData?.role ?? "owner";
  const isOwner = accessRole === "owner";
  const canEdit = accessRole === "owner" || accessRole === "editor";

  interface CollaboratorItem {
    id: string;
    invitedEmail: string;
    role: CollaboratorRole;
    status: "pending" | "accepted" | "declined";
    inviteToken: string;
    userName: string | null;
  }

  const { data: collabData } = useQuery({
    queryKey: ["project-collaborators", projectId],
    queryFn: async (): Promise<{
      collaborators: CollaboratorItem[];
      maxCollaborators: number;
    }> => {
      const res = await fetch(`/api/projects/${projectId}/collaborators`);
      if (!res.ok) return { collaborators: [], maxCollaborators: 5 };
      return (await res.json()) as {
        collaborators: CollaboratorItem[];
        maxCollaborators: number;
      };
    },
  });

  const collaborators = collabData?.collaborators ?? [];
  const maxCollaborators = collabData?.maxCollaborators ?? 5;

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/collaborators`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Failed to send invite");
      }
      return res.json();
    },
    onSuccess: () => {
      setInviteEmail("");
      setActionError(null);
      void queryClient.invalidateQueries({
        queryKey: ["project-collaborators", projectId],
      });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : "Invite failed");
    },
  });

  const updateCollabRoleMutation = useMutation({
    mutationFn: async ({
      collaboratorId,
      role,
    }: {
      collaboratorId: string;
      role: CollaboratorRole;
    }) => {
      const res = await fetch(
        `/api/projects/${projectId}/collaborators/${collaboratorId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role }),
        },
      );
      if (!res.ok) throw new Error("Failed to update collaborator role");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["project-collaborators", projectId],
      });
    },
  });

  const removeCollabMutation = useMutation({
    mutationFn: async (collaboratorId: string) => {
      const res = await fetch(
        `/api/projects/${projectId}/collaborators/${collaboratorId}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("Failed to remove collaborator");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["project-collaborators", projectId],
      });
    },
  });

  async function handleCopyInviteLink(token: string, id: string) {
    const url = `${window.location.origin}/studio/invites?token=${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInviteId(id);
      setTimeout(() => setCopiedInviteId(null), 1600);
    } catch {
      // ignore
    }
  }

  const { data: primaryScript } = useQuery({
    queryKey: ["project-primary-script", projectId],
    queryFn: async (): Promise<Script | null> => {
      const res = await fetch(`/api/projects/${projectId}/scripts`);
      if (!res.ok) return null;
      const data = (await res.json()) as { scripts: Script[] };
      return data.scripts[0] ?? null;
    },
  });

  const { data: publishStatus } = useQuery({
    queryKey: ["project-publish-status", projectId],
    queryFn: async (): Promise<{
      visibility: PublishVisibility;
      launch: ScriptLaunch | null;
    }> => {
      const res = await fetch(`/api/projects/${projectId}/publish`);
      if (!res.ok) return { visibility: "private", launch: null };
      return (await res.json()) as {
        visibility: PublishVisibility;
        launch: ScriptLaunch | null;
      };
    },
  });

  const [selectedVisibility, setSelectedVisibility] =
    React.useState<PublishVisibility | null>(null);

  const activeVisibility: PublishVisibility =
    selectedVisibility ?? publishStatus?.visibility ?? "private";

  const savePublishMutation = useMutation({
    mutationFn: async (visibility: PublishVisibility) => {
      const res = await fetch(`/api/projects/${projectId}/publish`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Failed to update publishing settings");
      }
      return (await res.json()) as {
        visibility: PublishVisibility;
        launch: ScriptLaunch | null;
      };
    },
    onSuccess: () => {
      setSelectedVisibility(null);
      setActionError(null);
      void queryClient.invalidateQueries({
        queryKey: ["project-publish-status", projectId],
      });
      void queryClient.invalidateQueries({ queryKey: ["public-launches"] });
      setSavedPublishFlash(true);
      setTimeout(() => setSavedPublishFlash(false), 1800);
    },
    onError: (err) => {
      setActionError(
        err instanceof Error ? err.message : "Failed to update publishing",
      );
    },
  });

  const [storyDraft, setStoryDraft] = React.useState<{
    title: string;
    format: Project["format"];
    genre: string;
    logline: string;
  } | null>(null);

  const [scriptDraft, setScriptDraft] = React.useState<{
    title: string;
    subtitle: string;
    writtenBy: string;
    contactInfo: string;
    draftNumber: number;
  } | null>(null);

  const storyForm = storyDraft ?? {
    title: project?.title ?? "",
    format: project?.format ?? "feature",
    genre: project?.genre ?? "",
    logline: project?.logline ?? "",
  };

  const scriptForm = scriptDraft ?? {
    title: primaryScript?.title ?? "",
    subtitle: primaryScript?.subtitle ?? "",
    writtenBy: primaryScript?.writtenBy ?? "",
    contactInfo: primaryScript?.contactInfo ?? "",
    draftNumber: primaryScript?.draftNumber ?? 1,
  };

  const saveStoryMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: storyForm.title.trim(),
          format: storyForm.format,
          genre: storyForm.genre.trim() || null,
          logline: storyForm.logline.trim() || null,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Failed to save story settings");
      }
      return (await res.json()) as { project: Project };
    },
    onSuccess: () => {
      setStoryDraft(null);
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      setSavedStoryFlash(true);
      setTimeout(() => setSavedStoryFlash(false), 1800);
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : "Save failed");
    },
  });

  const saveScriptMutation = useMutation({
    mutationFn: async () => {
      if (!primaryScript) return null;
      const res = await fetch(`/api/scripts/${primaryScript.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: scriptForm.title.trim(),
          subtitle: scriptForm.subtitle.trim() || null,
          writtenBy: scriptForm.writtenBy.trim(),
          contactInfo: scriptForm.contactInfo.trim() || null,
          draftNumber: Math.max(1, Number(scriptForm.draftNumber) || 1),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Failed to save script metadata");
      }
      return (await res.json()) as { script: Script };
    },
    onSuccess: () => {
      setScriptDraft(null);
      setActionError(null);
      void queryClient.invalidateQueries({
        queryKey: ["project-primary-script", projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["project-script-tree", projectId],
      });
      setSavedScriptFlash(true);
      setTimeout(() => setSavedScriptFlash(false), 1800);
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : "Save failed");
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (nextStatus: "active" | "archived") => {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error("Failed to update story status");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete story");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      router.push("/studio");
    },
  });

  async function handleExportJson() {
    if (!project) return;
    setExportingJson(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/backup/export`, {
        method: "POST",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Failed to export story JSON");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "story"}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExportingJson(false);
    }
  }

  function handleDeleteStory() {
    if (!project) return;
    const confirmed = window.confirm(
      `Permanently delete "${project.title}" and all its scripts, scenes, and Story Bible data? This cannot be undone.`,
    );
    if (!confirmed) return;
    deleteMutation.mutate();
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <EmptyState
        title="Could not load story settings"
        description={error instanceof Error ? error.message : "Story not found"}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-accent-ink" />
            <h1 className="font-serif text-3xl text-ink-primary">
              Story Settings
            </h1>
            <Badge variant={project.status === "archived" ? "seal" : "ink"}>
              {project.status}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-ink-secondary">
            Settings scoped exclusively to{" "}
            <span className="font-medium text-ink-primary">{project.title}</span>.
          </p>
        </div>
      </div>

      {actionError ? (
        <div className="rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-2.5 text-xs text-status-danger">
          {actionError}
        </div>
      ) : null}

      {/* Collaboration (Works for both Private & Published Stories, Max 5) */}
      <section className="rounded-lg border border-border-subtle bg-elevated p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-accent-ink" />
            <h2 className="font-serif text-lg text-ink-primary">
              Collaborators
            </h2>
            <Badge variant="ink">
              {collaborators.length} / {maxCollaborators}
            </Badge>
          </div>
          <Link
            href={`/studio/${projectId}/review`}
            className="text-xs font-medium text-accent-ink hover:underline"
          >
            Open Read &amp; Notes Mode →
          </Link>
        </div>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Invite up to {maxCollaborators} collaborators by email to private or
          published stories. Only the story owner can delete the story.
        </p>

        {isOwner ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!inviteEmail.trim()) return;
              inviteMutation.mutate();
            }}
            className="mt-4 flex flex-col gap-2 sm:flex-row"
          >
            <Input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="collaborator@example.com"
              disabled={collaborators.length >= maxCollaborators}
              className="flex-1"
            />
            <select
              value={inviteRole}
              onChange={(e) =>
                setInviteRole(e.target.value as CollaboratorRole)
              }
              disabled={collaborators.length >= maxCollaborators}
              className="h-9 rounded-md border border-border-strong bg-elevated px-2.5 text-xs text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <option value="commenter">Read Only (Can Leave Notes)</option>
              <option value="editor">Read &amp; Update</option>
            </select>
            <Button
              type="submit"
              size="sm"
              disabled={
                inviteMutation.isPending ||
                collaborators.length >= maxCollaborators ||
                !inviteEmail.trim()
              }
            >
              <UserPlus className="h-3.5 w-3.5" />
              {inviteMutation.isPending ? "Sending..." : "Send Invite"}
            </Button>
          </form>
        ) : (
          <p className="mt-3 text-xs text-ink-muted">
            Your access level:{" "}
            <strong className="text-ink-primary">
              {accessRole === "editor"
                ? "Read & Update"
                : "Read Only (Can Leave Notes)"}
            </strong>
            . Only the story owner can manage collaborators or delete this story.
          </p>
        )}

        <div className="mt-4 space-y-2">
          {collaborators.length === 0 ? (
            <p className="text-xs text-ink-muted">
              No collaborators invited yet.
            </p>
          ) : (
            collaborators.map((collab) => (
              <div
                key={collab.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-subtle bg-surface px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                    <span className="truncate font-medium text-ink-primary">
                      {collab.userName || collab.invitedEmail}
                    </span>
                    <Badge
                      variant={
                        collab.status === "accepted" ? "success" : "seal"
                      }
                    >
                      {collab.status}
                    </Badge>
                  </div>
                  {collab.userName ? (
                    <p className="ml-5 text-[11px] text-ink-muted">
                      {collab.invitedEmail}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5">
                  {collab.status === "pending" && isOwner ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        void handleCopyInviteLink(collab.inviteToken, collab.id)
                      }
                    >
                      {copiedInviteId === collab.id ? (
                        <>
                          <Check className="h-3 w-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy Link
                        </>
                      )}
                    </Button>
                  ) : null}

                  {isOwner ? (
                    <>
                      <select
                        value={collab.role}
                        onChange={(e) =>
                          updateCollabRoleMutation.mutate({
                            collaboratorId: collab.id,
                            role: e.target.value as CollaboratorRole,
                          })
                        }
                        className="h-7 rounded-sm border border-border-subtle bg-elevated px-2 text-[11px] text-ink-primary"
                      >
                        <option value="commenter">Read Only (Notes)</option>
                        <option value="editor">Read &amp; Update</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => removeCollabMutation.mutate(collab.id)}
                        title="Remove collaborator"
                        className="rounded-xs p-1 text-ink-muted hover:text-status-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <Badge>
                      {collab.role === "editor"
                        ? "Read & Update"
                        : "Read Only (Notes)"}
                    </Badge>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Publishing & Visibility */}
      <section className="rounded-lg border border-border-subtle bg-elevated p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-accent-ink" />
            <h2 className="font-serif text-lg text-ink-primary">
              Publishing &amp; Access
            </h2>
          </div>
          {publishStatus?.launch ? (
            <div className="flex items-center gap-3 text-xs">
              <Link
                href={`/launch/${publishStatus.launch.slug}`}
                className="inline-flex items-center gap-1 font-medium text-accent-ink hover:underline"
              >
                View Public Script
                <ExternalLink className="h-3 w-3" />
              </Link>
              <Link
                href="/feed"
                className="text-ink-secondary hover:text-ink-primary hover:underline"
              >
                Open Feed
              </Link>
            </div>
          ) : null}
        </div>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Choose whether to publish this story to the reader feed and how others
          can use it. Private writer notes (<code>//</code>) are always hidden
          from public readers.
        </p>

        <div className="mt-4 space-y-2.5">
          {PUBLISH_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isSelected = activeVisibility === option.value;
            return (
              <label
                key={option.value}
                className={cn(
                  "flex items-start gap-3 rounded-md border p-3.5 transition-colors cursor-pointer",
                  isSelected
                    ? "border-accent-ink bg-surface"
                    : "border-border-subtle bg-elevated hover:border-border-strong",
                )}
              >
                <input
                  type="radio"
                  name="story-publish-visibility"
                  value={option.value}
                  checked={isSelected}
                  onChange={() => setSelectedVisibility(option.value)}
                  className="mt-0.5 h-4 w-4 accent-accent-ink"
                />
                <Icon
                  className={cn(
                    "mt-0.5 h-4 w-4 shrink-0",
                    isSelected ? "text-accent-ink" : "text-ink-muted",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-ink-primary">
                    {option.title}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    {option.description}
                  </p>
                </div>
              </label>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-[11px] text-ink-muted">
            {publishStatus?.launch
              ? `Last published ${new Date(publishStatus.launch.publishedAt).toLocaleString()}`
              : "Currently private — not listed on the community feed."}
          </p>
          <Button
            type="button"
            size="sm"
            disabled={savePublishMutation.isPending}
            onClick={() => savePublishMutation.mutate(activeVisibility)}
          >
            {savedPublishFlash ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Updated
              </>
            ) : (
              <>
                <Globe className="h-3.5 w-3.5" />
                {savePublishMutation.isPending
                  ? "Updating..."
                  : activeVisibility === "private"
                    ? "Keep Private"
                    : publishStatus?.launch
                      ? "Update & Republish"
                      : "Publish Story"}
              </>
            )}
          </Button>
        </div>
      </section>

      {/* Story Details */}
      <section className="rounded-lg border border-border-subtle bg-elevated p-6">
        <h2 className="font-serif text-lg text-ink-primary">Story Details</h2>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Core metadata shown on your dashboard and story overview.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveStoryMutation.mutate();
          }}
          className="mt-4 space-y-4"
        >
          <div>
            <label
              htmlFor="story-title"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Story Title
            </label>
            <Input
              id="story-title"
              required
              value={storyForm.title}
              onChange={(e) =>
                setStoryDraft({ ...storyForm, title: e.target.value })
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="story-format"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Format
              </label>
              <select
                id="story-format"
                value={storyForm.format}
                onChange={(e) =>
                  setStoryDraft({
                    ...storyForm,
                    format: e.target.value as Project["format"],
                  })
                }
                className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 py-1.5 text-sm text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                <option value="feature">Feature Film</option>
                <option value="short">Short Film</option>
                <option value="series">Series</option>
                <option value="pilot">TV Pilot</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="story-genre"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Genre
              </label>
              <Input
                id="story-genre"
                value={storyForm.genre}
                onChange={(e) =>
                  setStoryDraft({ ...storyForm, genre: e.target.value })
                }
                placeholder="Drama, Sci-Fi, Thriller..."
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="story-logline"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Logline
            </label>
            <Textarea
              id="story-logline"
              rows={3}
              value={storyForm.logline}
              onChange={(e) =>
                setStoryDraft({ ...storyForm, logline: e.target.value })
              }
              placeholder="A one-sentence hook capturing your protagonist, conflict, and stakes..."
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={
                !canEdit ||
                saveStoryMutation.isPending ||
                !storyForm.title.trim()
              }
            >
              {savedStoryFlash ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Saved
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  {saveStoryMutation.isPending
                    ? "Saving..."
                    : "Save Story Details"}
                </>
              )}
            </Button>
          </div>
        </form>
      </section>

      {/* Screenplay Title Page Metadata */}
      {primaryScript ? (
        <section className="rounded-lg border border-border-subtle bg-elevated p-6">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-accent-ink" />
            <h2 className="font-serif text-lg text-ink-primary">
              Script &amp; Title Page
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Used on the exported PDF title page for this story&apos;s script.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveScriptMutation.mutate();
            }}
            className="mt-4 space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="script-title"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Script Title
                </label>
                <Input
                  id="script-title"
                  required
                  value={scriptForm.title}
                  onChange={(e) =>
                    setScriptDraft({ ...scriptForm, title: e.target.value })
                  }
                />
              </div>

              <div>
                <label
                  htmlFor="script-subtitle"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Subtitle
                </label>
                <Input
                  id="script-subtitle"
                  value={scriptForm.subtitle}
                  onChange={(e) =>
                    setScriptDraft({ ...scriptForm, subtitle: e.target.value })
                  }
                  placeholder="Optional subtitle or episode title"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="script-written-by"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Written By
                </label>
                <Input
                  id="script-written-by"
                  value={scriptForm.writtenBy}
                  onChange={(e) =>
                    setScriptDraft({ ...scriptForm, writtenBy: e.target.value })
                  }
                  placeholder="Your name or writing credit"
                />
              </div>

              <div>
                <label
                  htmlFor="script-draft"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Draft #
                </label>
                <Input
                  id="script-draft"
                  type="number"
                  min={1}
                  value={scriptForm.draftNumber}
                  onChange={(e) =>
                    setScriptDraft({
                      ...scriptForm,
                      draftNumber: Number(e.target.value) || 1,
                    })
                  }
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="script-contact"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Contact Info
              </label>
              <Textarea
                id="script-contact"
                rows={2}
                value={scriptForm.contactInfo}
                onChange={(e) =>
                  setScriptDraft({ ...scriptForm, contactInfo: e.target.value })
                }
                placeholder="Email, agent, or production office (shown bottom-left on title page)"
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={
                  saveScriptMutation.isPending || !scriptForm.title.trim()
                }
              >
                {savedScriptFlash ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Saved
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    {saveScriptMutation.isPending
                      ? "Saving..."
                      : "Save Title Page"}
                  </>
                )}
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      {/* Story Backup */}
      <section className="rounded-lg border border-border-subtle bg-elevated p-6">
        <h2 className="font-serif text-lg text-ink-primary">
          Story Data &amp; Backup
        </h2>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Download a complete JSON snapshot of this story&apos;s script, acts,
          sequences, scenes, and Story Bible.
        </p>
        <div className="mt-4">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportJson}
            disabled={exportingJson}
          >
            <FileJson className="h-4 w-4" />
            {exportingJson ? "Exporting JSON..." : "Export Story as JSON"}
          </Button>
        </div>
      </section>

      {/* Danger Zone (Owner Only) */}
      {isOwner ? (
        <section className="rounded-lg border border-status-danger/30 bg-elevated p-6">
        <h2 className="font-serif text-lg text-status-danger">Danger Zone</h2>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Archive or permanently delete only this story.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div>
            <p className="text-sm font-medium text-ink-primary">
              {project.status === "archived"
                ? "Restore this story"
                : "Archive this story"}
            </p>
            <p className="text-xs text-ink-secondary">
              {project.status === "archived"
                ? "Move this story back to your active projects list."
                : "Hide this story from active projects without deleting it."}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={archiveMutation.isPending}
            onClick={() =>
              archiveMutation.mutate(
                project.status === "archived" ? "active" : "archived",
              )
            }
          >
            {project.status === "archived" ? (
              <>
                <ArchiveRestore className="h-4 w-4" />
                Restore Story
              </>
            ) : (
              <>
                <Archive className="h-4 w-4" />
                Archive Story
              </>
            )}
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div>
            <p className="text-sm font-medium text-ink-primary">
              Delete this story
            </p>
            <p className="text-xs text-ink-secondary">
              Permanently deletes this story, all scripts, scenes, and Story
              Bible entries.
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            disabled={deleteMutation.isPending}
            onClick={handleDeleteStory}
          >
            <Trash2 className="h-4 w-4" />
            {deleteMutation.isPending ? "Deleting..." : "Delete Story"}
          </Button>
        </div>
      </section>
      ) : null}
    </div>
  );
}
