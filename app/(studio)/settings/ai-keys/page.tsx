"use client";

import * as React from "react";
import { KeyRound, Plus, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SafeUserApiKey } from "@/lib/ai/byok/key-vault.service";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui";

export default function AiKeysSettingsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [provider, setProvider] = React.useState<
    "gemini" | "openai" | "anthropic" | "openrouter" | "custom"
  >("openai");
  const [label, setLabel] = React.useState("");
  const [apiKey, setApiKey] = React.useState("");
  const [baseUrl, setBaseUrl] = React.useState("");

  const { data: keys, isLoading } = useQuery({
    queryKey: ["byok-keys"],
    queryFn: async () => {
      const res = await fetch("/api/settings/ai-keys");
      if (!res.ok) throw new Error("Failed to load API keys");
      const body = (await res.json()) as { keys: SafeUserApiKey[] };
      return body.keys;
    },
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/settings/ai-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, label, apiKey, baseUrl }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Failed to save key");
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["byok-keys"] });
      setLabel("");
      setApiKey("");
      setBaseUrl("");
      setOpen(false);
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (keyId: string) => {
      await fetch(`/api/settings/ai-keys/${keyId}`, { method: "DELETE" });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["byok-keys"] });
    },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-ink-primary">
            AI Provider Keys (BYOK Vault)
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Encrypted at rest with AES-256-GCM. Keys are never returned in
            plaintext after saving.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Key
        </Button>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : !keys || keys.length === 0 ? (
          <EmptyState
            icon={<KeyRound className="h-5 w-5" />}
            title="No custom provider keys"
            description="Add your own OpenAI, Anthropic, Gemini, OpenRouter, or custom endpoint key."
          />
        ) : (
          <div className="space-y-3">
            {keys.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 rounded-lg border border-border-subtle bg-elevated p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="ink">{item.provider}</Badge>
                    <span className="font-medium text-sm text-ink-primary">
                      {item.label}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-muted">
                    ••••••••••••{item.keyLast4}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => revokeMutation.mutate(item.id)}
                  aria-label="Revoke API key"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Provider Key</DialogTitle>
            <DialogDescription>
              Stored encrypted with AES-256-GCM and decrypted only in memory on
              the server.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addMutation.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Provider
              </label>
              <select
                value={provider}
                onChange={(e) =>
                  setProvider(e.target.value as typeof provider)
                }
                className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 text-sm"
              >
                <option value="gemini">Google Gemini</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="openrouter">OpenRouter</option>
                <option value="custom">Custom OpenAI-Compatible</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Label
              </label>
              <Input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Personal OpenAI Key"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                API Key
              </label>
              <Input
                required
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
              />
            </div>
            {provider === "custom" ? (
              <div>
                <label className="mb-1 block text-xs text-ink-secondary">
                  Base URL
                </label>
                <Input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.example.com/v1"
                />
              </div>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={addMutation.isPending}>
                Encrypt &amp; Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
