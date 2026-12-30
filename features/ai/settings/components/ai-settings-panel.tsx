"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, KeyRound, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { Badge, Button, Input } from "@/components/ui";
import {
  useEditorStore,
  type ContinuityRunMode,
} from "@/stores/use-editor-store";
import { useAiStatus } from "@/features/ai/hooks/use-ai-status";
import { cn } from "@/lib/utils";

interface SafeKey {
  id: string;
  provider: "gemini" | "openai" | "anthropic" | "openrouter" | "custom";
  label: string;
  baseUrl: string | null;
  keyLast4: string;
  isActive: boolean;
}

export function AiSettingsPanel() {
  const queryClient = useQueryClient();
  const { aiConfigured } = useAiStatus();
  const continuityRunMode = useEditorStore((s) => s.continuityRunMode);
  const setContinuityRunMode = useEditorStore((s) => s.setContinuityRunMode);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("scriptoria-continuity-mode");
      if (saved === "auto" || saved === "manual") {
        setContinuityRunMode(saved);
      }
    } catch {
      // ignore
    }
  }, [setContinuityRunMode]);

  const [provider, setProvider] =
    React.useState<SafeKey["provider"]>("gemini");
  const [label, setLabel] = React.useState("");
  const [apiKey, setApiKey] = React.useState("");
  const [baseUrl, setBaseUrl] = React.useState("");
  const [testStatus, setTestStatus] = React.useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["user-api-keys"],
    queryFn: async () => {
      const res = await fetch("/api/settings/ai-keys");
      if (!res.ok) throw new Error("Failed to load API keys");
      return (await res.json()) as { keys: SafeKey[] };
    },
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/settings/ai-keys/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey, baseUrl: baseUrl || undefined }),
      });
      const body = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Key test failed");
      return body.message || "Verified";
    },
    onSuccess: (msg) => setTestStatus(msg),
    onError: (err) =>
      setTestStatus(err instanceof Error ? err.message : "Test failed"),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/settings/ai-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          label: label.trim() || `My ${provider.toUpperCase()} Key`,
          apiKey,
          baseUrl: baseUrl || undefined,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Failed to verify and save key");
      }
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["user-api-keys"] });
      void queryClient.invalidateQueries({ queryKey: ["ai-status"] });
      setLabel("");
      setApiKey("");
      setBaseUrl("");
      setTestStatus("Key verified with provider, encrypted (AES-256-GCM), and saved. AI features are now unlocked!");
    },
    onError: (err) => {
      setTestStatus(err instanceof Error ? err.message : "Failed to save key");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (keyId: string) => {
      const res = await fetch(`/api/settings/ai-keys/${keyId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to revoke key");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["user-api-keys"] });
      void queryClient.invalidateQueries({ queryKey: ["ai-status"] });
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="border-b border-border-subtle pb-4">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          100% Free BYOK Platform
        </p>
        <h1 className="font-serif text-3xl text-ink-primary">AI Settings</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Connect your own Gemini, OpenAI (ChatGPT), Anthropic (Claude), or custom API keys. Keys are encrypted at rest with AES-256-GCM and never returned in plaintext.
        </p>
      </div>

      {/* Global Continuity & AI Loophole Check Setting (Only visible once AI is configured) */}
      {aiConfigured ? (
        <div className="rounded-lg border border-border-subtle bg-elevated p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-accent-ink" />
          <h2 className="text-sm font-medium text-ink-primary">
            Continuity &amp; AI Loophole Check on Commit
          </h2>
        </div>
        <p className="text-xs text-ink-secondary">
          Choose whether AI automatically scans your screenplay for plot
          loopholes, continuity errors, and fix suggestions whenever you push a
          new commit, or only when you trigger it manually.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              {
                value: "manual" as ContinuityRunMode,
                title: "Manual",
                desc: "Run AI loophole & continuity checks only when you click Run Check.",
              },
              {
                value: "auto" as ContinuityRunMode,
                title: "Automatic on New Commit",
                desc: "Automatically run AI loophole detection & fix suggestions every time you push a commit.",
              },
            ] as const
          ).map((opt) => {
            const active = continuityRunMode === opt.value;
            return (
              <label
                key={opt.value}
                className={cn(
                  "flex items-start gap-2.5 rounded-md border p-3.5 text-xs transition-colors cursor-pointer",
                  active
                    ? "border-accent-ink bg-surface"
                    : "border-border-subtle bg-canvas hover:border-border-strong",
                )}
              >
                <input
                  type="radio"
                  name="continuity-run-mode"
                  value={opt.value}
                  checked={active}
                  onChange={() => setContinuityRunMode(opt.value)}
                  className="mt-0.5 h-3.5 w-3.5 accent-accent-ink"
                />
                <span>
                  <strong className="block text-ink-primary">{opt.title}</strong>
                  <span className="mt-0.5 block text-ink-secondary">
                    {opt.desc}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </div>
      ) : (
        <div className="rounded-lg border border-border-subtle bg-surface px-4 py-3 text-xs text-ink-secondary">
          AI features (Copilot, Story Memory, Continuity Checker, and Image
          Studio) are currently hidden. Add and verify a working API key below
          to unlock them across the app.
        </div>
      )}

      <div className="rounded-lg border border-border-subtle bg-elevated p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-medium text-ink-primary">
          <KeyRound className="h-4 w-4 text-accent-ink" />
          <span>Add Provider API Key</span>
        </h2>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-ink-secondary">Provider</label>
            <select
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink-primary"
              value={provider}
              onChange={(e) => setProvider(e.target.value as SafeKey["provider"])}
            >
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI (ChatGPT)</option>
              <option value="anthropic">Anthropic (Claude)</option>
              <option value="openrouter">OpenRouter</option>
              <option value="custom">Custom OpenAI-Compatible</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-ink-secondary">Label</label>
            <Input
              placeholder="e.g. Personal Gemini Key"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-ink-secondary">API Key</label>
            <Input
              type="password"
              placeholder="Paste your provider API key..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-ink-secondary">
              Base URL (optional, for custom endpoints)
            </label>
            <Input
              placeholder="https://api.example.com/v1"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
            />
          </div>
        </div>

        {testStatus ? (
          <p className="flex items-center gap-1.5 text-xs text-accent-ink">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{testStatus}</span>
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={!apiKey.trim() || testMutation.isPending}
            onClick={() => testMutation.mutate()}
          >
            {testMutation.isPending ? "Testing..." : "Test Connection"}
          </Button>
          <Button
            size="sm"
            disabled={!apiKey.trim() || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{saveMutation.isPending ? "Encrypting..." : "Save Encrypted Key"}</span>
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-medium text-ink-primary">
          Saved Keys ({data?.keys.length ?? 0})
        </h2>
        {(data?.keys ?? []).length === 0 ? (
          <div className="rounded-lg border border-border-subtle bg-elevated p-6 text-sm text-ink-muted">
            No API keys configured yet. Add one above to power Copilot, Conversations, and Image Studio.
          </div>
        ) : (
          <div className="space-y-2">
            {(data?.keys ?? []).map((k) => (
              <div
                key={k.id}
                className="flex items-center justify-between rounded-lg border border-border-subtle bg-elevated px-4 py-3"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-ink-primary">
                      {k.label}
                    </span>
                    <Badge variant="ink">{k.provider.toUpperCase()}</Badge>
                  </div>
                  <p className="font-mono text-xs text-ink-muted">
                    ••••••••{k.keyLast4}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Revoke key"
                  onClick={() => deleteMutation.mutate(k.id)}
                >
                  <Trash2 className="h-4 w-4 text-ink-muted" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
