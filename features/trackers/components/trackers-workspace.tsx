"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Eye,
  GitBranch,
  Radar,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge, Button, Input } from "@/components/ui";
import type { ImpactAnalysisResult } from "@/lib/story/impact-engine";

interface TrackersBundle {
  scenes: Array<{
    id: string;
    sceneNumber: string | null;
    heading: string;
    orderIndex: number;
  }>;
  characters: Array<{ id: string; name: string; role: string }>;
  locations: Array<{ id: string; name: string }>;
  secrets: Array<{
    id: string;
    title: string;
    description: string;
    status: string;
    revealSceneId: string | null;
  }>;
  secretKnowledge: Array<{
    id: string;
    secretId: string;
    characterId: string;
    state: "knows" | "suspects" | "unaware";
    changedInSceneId: string | null;
  }>;
  plotThreads: Array<{
    id: string;
    title: string;
    description: string;
    status: string;
    startSceneId: string | null;
    resolutionSceneId: string | null;
    color: string;
  }>;
  foreshadowing: Array<{
    id: string;
    setupSceneId: string;
    setupNote: string;
    payoffSceneId: string | null;
    payoffNote: string | null;
    status: string;
  }>;
  heatmaps: {
    characterPresence: Array<{
      characterId: string;
      characterName: string;
      role: string;
      sceneCount: number;
    }>;
    locationUsage: Array<{
      locationId: string;
      locationName: string;
      sceneCount: number;
    }>;
  };
}

type TabKey = "secrets" | "threads" | "foreshadowing" | "heatmaps" | "impact";

export function TrackersWorkspace({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = React.useState<TabKey>("secrets");

  // Form states
  const [secretTitle, setSecretTitle] = React.useState("");
  const [secretDesc, setSecretDesc] = React.useState("");
  const [threadTitle, setThreadTitle] = React.useState("");
  const [threadDesc, setThreadDesc] = React.useState("");
  const [setupSceneId, setSetupSceneId] = React.useState("");
  const [setupNote, setSetupNote] = React.useState("");

  // Impact analyzer state
  const [impactEntityName, setImpactEntityName] = React.useState("");
  const [impactAttr, setImpactAttr] = React.useState("profession");
  const [impactOld, setImpactOld] = React.useState("");
  const [impactNew, setImpactNew] = React.useState("");
  const [impactResult, setImpactResult] = React.useState<ImpactAnalysisResult | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["trackers", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/trackers`);
      if (!res.ok) throw new Error("Failed to load trackers");
      return (await res.json()) as TrackersBundle;
    },
  });

  const postTracker = useMutation({
    mutationFn: async (body: { kind: string; payload: Record<string, unknown> }) => {
      const res = await fetch(`/api/projects/${projectId}/trackers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to save tracker item");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trackers", projectId] });
    },
  });

  const runImpact = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/impact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: "character",
          entityName: impactEntityName,
          attributeName: impactAttr,
          oldValue: impactOld,
          newValue: impactNew,
        }),
      });
      if (!res.ok) throw new Error("Impact analysis failed");
      return (await res.json()) as ImpactAnalysisResult;
    },
    onSuccess: (result) => setImpactResult(result),
  });

  const tabs: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: "secrets", label: "Secret Tracker", icon: Eye },
    { key: "threads", label: "Plot Threads", icon: GitBranch },
    { key: "foreshadowing", label: "Foreshadowing", icon: Sparkles },
    { key: "heatmaps", label: "Presence & Usage", icon: Users },
    { key: "impact", label: "Change Impact", icon: Radar },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Story Intelligence
          </p>
          <h1 className="font-serif text-3xl text-ink-primary">
            Narrative Trackers
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Track who knows what, parallel plot threads, planted clues, presence heatmaps, and change impact.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <Button
              key={tab.key}
              variant={isActive ? "primary" : "secondary"}
              size="sm"
              onClick={() => setActiveTab(tab.key)}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </Button>
          );
        })}
      </div>

      {isLoading || !data ? (
        <div className="rounded-lg border border-border-subtle bg-elevated p-8 text-sm text-ink-muted">
          Loading narrative trackers...
        </div>
      ) : null}

      {data && activeTab === "secrets" ? (
        <div className="space-y-6">
          <div className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-3">
            <h2 className="text-sm font-medium text-ink-primary">Add Story Secret</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                placeholder="Secret title (e.g. The Detective is the Informant)"
                value={secretTitle}
                onChange={(e) => setSecretTitle(e.target.value)}
              />
              <Input
                placeholder="Short description"
                value={secretDesc}
                onChange={(e) => setSecretDesc(e.target.value)}
              />
            </div>
            <Button
              size="sm"
              disabled={!secretTitle.trim() || postTracker.isPending}
              onClick={() => {
                postTracker.mutate(
                  { kind: "secret", payload: { title: secretTitle, description: secretDesc } },
                  {
                    onSuccess: () => {
                      setSecretTitle("");
                      setSecretDesc("");
                    },
                  },
                );
              }}
            >
              Add Secret
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border-subtle bg-elevated">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface text-xs uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Secret</th>
                  {data.characters.map((c) => (
                    <th key={c.id} className="px-4 py-3">
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.secrets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(2, data.characters.length + 1)}
                      className="px-4 py-6 text-center text-ink-muted"
                    >
                      No secrets tracked yet.
                    </td>
                  </tr>
                ) : (
                  data.secrets.map((secret) => (
                    <tr key={secret.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-primary">{secret.title}</p>
                        {secret.description ? (
                          <p className="text-xs text-ink-secondary">{secret.description}</p>
                        ) : null}
                      </td>
                      {data.characters.map((char) => {
                        const record = data.secretKnowledge.find(
                          (k) => k.secretId === secret.id && k.characterId === char.id,
                        );
                        const state = record?.state ?? "unaware";
                        return (
                          <td key={char.id} className="px-4 py-3">
                            <select
                              className="rounded-md border border-border-strong bg-canvas px-2 py-1 text-xs text-ink-primary"
                              value={state}
                              onChange={(e) =>
                                postTracker.mutate({
                                  kind: "secret_knowledge",
                                  payload: {
                                    secretId: secret.id,
                                    characterId: char.id,
                                    state: e.target.value,
                                  },
                                })
                              }
                            >
                              <option value="unaware">Unaware</option>
                              <option value="suspects">Suspects</option>
                              <option value="knows">Knows</option>
                            </select>
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {data && activeTab === "threads" ? (
        <div className="space-y-6">
          <div className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-3">
            <h2 className="text-sm font-medium text-ink-primary">Add Plot Thread</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                placeholder="Thread title (e.g. Political Conspiracy)"
                value={threadTitle}
                onChange={(e) => setThreadTitle(e.target.value)}
              />
              <Input
                placeholder="Description"
                value={threadDesc}
                onChange={(e) => setThreadDesc(e.target.value)}
              />
            </div>
            <Button
              size="sm"
              disabled={!threadTitle.trim() || postTracker.isPending}
              onClick={() =>
                postTracker.mutate(
                  { kind: "plot_thread", payload: { title: threadTitle, description: threadDesc } },
                  {
                    onSuccess: () => {
                      setThreadTitle("");
                      setThreadDesc("");
                    },
                  },
                )
              }
            >
              Add Plot Thread
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {data.plotThreads.map((thread) => (
              <div
                key={thread.id}
                className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-medium text-ink-primary">{thread.title}</h3>
                  <Badge variant={thread.status === "resolved" ? "ink" : "default"}>
                    {thread.status}
                  </Badge>
                </div>
                {thread.description ? (
                  <p className="text-xs text-ink-secondary">{thread.description}</p>
                ) : null}
                {!thread.resolutionSceneId && thread.status !== "resolved" ? (
                  <p className="flex items-center gap-1 text-xs text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>No resolution scene linked yet</span>
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {data && activeTab === "foreshadowing" ? (
        <div className="space-y-6">
          <div className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-3">
            <h2 className="text-sm font-medium text-ink-primary">Plant Foreshadowing Clue</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <select
                className="rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink-primary"
                value={setupSceneId}
                onChange={(e) => setSetupSceneId(e.target.value)}
              >
                <option value="">Select setup scene...</option>
                {data.scenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.sceneNumber ? `#${s.sceneNumber} ` : ""}
                    {s.heading}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Planted clue / setup note"
                value={setupNote}
                onChange={(e) => setSetupNote(e.target.value)}
              />
            </div>
            <Button
              size="sm"
              disabled={!setupSceneId || !setupNote.trim() || postTracker.isPending}
              onClick={() =>
                postTracker.mutate(
                  {
                    kind: "foreshadowing",
                    payload: { setupSceneId, setupNote, status: "planted" },
                  },
                  {
                    onSuccess: () => {
                      setSetupNote("");
                    },
                  },
                )
              }
            >
              Plant Clue
            </Button>
          </div>

          <div className="space-y-3">
            {data.foreshadowing.map((item) => {
              const isOrphaned = !item.payoffSceneId;
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-elevated p-4"
                >
                  <div>
                    <p className="text-sm font-medium text-ink-primary">{item.setupNote}</p>
                    <p className="text-xs text-ink-secondary">
                      {item.payoffNote || "No payoff recorded yet"}
                    </p>
                  </div>
                  <Badge variant={isOrphaned ? "default" : "ink"}>
                    {isOrphaned ? "Orphaned Setup" : item.status}
                  </Badge>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {data && activeTab === "heatmaps" ? (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-3">
            <h2 className="text-sm font-medium text-ink-primary">Character Presence Heatmap</h2>
            {data.heatmaps.characterPresence.map((row) => (
              <div key={row.characterId} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-ink-primary">{row.characterName}</span>
                  <span className="text-ink-muted">{row.sceneCount} scene(s)</span>
                </div>
                <div className="h-2 rounded-full bg-surface overflow-hidden">
                  <div
                    className="h-full bg-accent-ink"
                    style={{
                      width: `${Math.min(
                        100,
                        data.scenes.length > 0
                          ? Math.round((row.sceneCount / data.scenes.length) * 100)
                          : 0,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-3">
            <h2 className="text-sm font-medium text-ink-primary">Location Usage Heatmap</h2>
            {data.heatmaps.locationUsage.map((row) => (
              <div key={row.locationId} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-ink-primary">{row.locationName}</span>
                  <span className="text-ink-muted">{row.sceneCount} scene(s)</span>
                </div>
                <div className="h-2 rounded-full bg-surface overflow-hidden">
                  <div
                    className="h-full bg-accent-seal"
                    style={{
                      width: `${Math.min(
                        100,
                        data.scenes.length > 0
                          ? Math.round((row.sceneCount / data.scenes.length) * 100)
                          : 0,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {activeTab === "impact" ? (
        <div className="space-y-6">
          <div className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-3">
            <h2 className="text-sm font-medium text-ink-primary">
              Story Change Impact Analyzer (Read-Only)
            </h2>
            <p className="text-xs text-ink-secondary">
              Preview every scene, dialogue line, relationship, and plot thread affected by changing a core story fact. Scriptoria never auto-modifies your script.
            </p>
            <div className="grid gap-3 md:grid-cols-4">
              <Input
                placeholder="Character / Entity name"
                value={impactEntityName}
                onChange={(e) => setImpactEntityName(e.target.value)}
              />
              <Input
                placeholder="Attribute (e.g. profession)"
                value={impactAttr}
                onChange={(e) => setImpactAttr(e.target.value)}
              />
              <Input
                placeholder="Old value (e.g. Professor)"
                value={impactOld}
                onChange={(e) => setImpactOld(e.target.value)}
              />
              <Input
                placeholder="New value (e.g. Journalist)"
                value={impactNew}
                onChange={(e) => setImpactNew(e.target.value)}
              />
            </div>
            <Button
              size="sm"
              disabled={
                !impactEntityName.trim() ||
                !impactOld.trim() ||
                !impactNew.trim() ||
                runImpact.isPending
              }
              onClick={() => runImpact.mutate()}
            >
              {runImpact.isPending ? "Analyzing..." : "Analyze Impact"}
            </Button>
          </div>

          {impactResult ? (
            <div className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-4">
              <p className="text-sm font-medium text-ink-primary">{impactResult.summary}</p>
              {impactResult.impactedScenes.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Affected Scenes ({impactResult.impactedScenes.length})
                  </h3>
                  {impactResult.impactedScenes.map((hit, idx) => (
                    <div
                      key={`${hit.sceneId}-${idx}`}
                      className="rounded-md border border-border-subtle bg-surface p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-ink-primary">{hit.heading}</span>
                        <Badge>{hit.reason.replaceAll("_", " ")}</Badge>
                      </div>
                      <p className="text-ink-secondary">&ldquo;{hit.excerpt}&rdquo;</p>
                      <p className="text-accent-ink">Suggested: {hit.suggestedRevision}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
