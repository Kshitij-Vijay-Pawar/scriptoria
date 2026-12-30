"use client";

import * as React from "react";
import { Check, PlusCircle, Send, Sparkles, Square, X } from "lucide-react";
import type { CopilotActionType } from "@/lib/validators/ai";
import { Badge, Button, Textarea } from "@/components/ui";
import { useCopilotStore } from "@/stores/copilot-store";

export interface AICopilotPanelProps {
  projectId: string;
  sceneId: string | null;
  sceneHeading: string;
  onAcceptReplace: (text: string) => Promise<void>;
  onInsertAppend: (text: string) => void;
}

const QUICK_ACTIONS: Array<{ type: CopilotActionType; label: string }> = [
  { type: "continue", label: "Continue" },
  { type: "rewrite", label: "Rewrite" },
  { type: "expand", label: "Expand" },
  { type: "shorten", label: "Shorten" },
  { type: "improve", label: "Improve" },
  { type: "translate", label: "Translate" },
  { type: "alternative", label: "Alternative" },
  { type: "dialogue", label: "Dialogue" },
  { type: "emotion", label: "Emotion" },
  { type: "tension", label: "Tension" },
  { type: "realism", label: "Realism" },
  { type: "cinematic", label: "Cinematic" },
];

export function AICopilotPanel({
  projectId,
  sceneId,
  sceneHeading,
  onAcceptReplace,
  onInsertAppend,
}: AICopilotPanelProps) {
  const isStreaming = useCopilotStore((s) => s.isStreaming);
  const streamedText = useCopilotStore((s) => s.streamedText);
  const error = useCopilotStore((s) => s.error);
  const conversationId = useCopilotStore((s) => s.conversationId);
  const startStream = useCopilotStore((s) => s.startStream);
  const appendChunk = useCopilotStore((s) => s.appendChunk);
  const setConversationId = useCopilotStore((s) => s.setConversationId);
  const finishStream = useCopilotStore((s) => s.finishStream);
  const setError = useCopilotStore((s) => s.setError);
  const clearOutput = useCopilotStore((s) => s.clearOutput);

  const [prompt, setPrompt] = React.useState("");
  const abortRef = React.useRef<AbortController | null>(null);

  async function runAction(actionType: CopilotActionType, customPrompt = "") {
    if (!sceneId || isStreaming) return;

    const controller = new AbortController();
    abortRef.current = controller;
    startStream(actionType);

    try {
      const res = await fetch("/api/ai/copilot/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          projectId,
          sceneId,
          conversationId: conversationId ?? undefined,
          actionType,
          prompt: customPrompt,
        }),
      });

      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error || `Copilot request failed (${res.status})`);
        return;
      }

      const convHeader = res.headers.get("X-Conversation-Id");
      if (convHeader) setConversationId(convHeader);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        appendChunk(decoder.decode(value, { stream: true }));
      }
      finishStream();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        finishStream();
        return;
      }
      setError(err instanceof Error ? err.message : "Streaming interrupted");
    } finally {
      abortRef.current = null;
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border-subtle bg-surface">
      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent-ink" />
          <span className="font-serif text-base text-ink-primary">
            AI Copilot
          </span>
        </div>
        <Badge variant="ink" className="max-w-36 truncate">
          {sceneHeading}
        </Badge>
      </div>

      <div className="border-b border-border-subtle p-3">
        <div className="grid grid-cols-2 gap-1.5">
          {QUICK_ACTIONS.map((action) => (
            <Button
              key={action.type}
              variant="secondary"
              size="sm"
              disabled={!sceneId || isStreaming}
              onClick={() => void runAction(action.type)}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5">
        {error ? (
          <div className="rounded-md border border-status-danger/30 bg-status-danger/10 p-3 text-xs text-status-danger">
            {error}
          </div>
        ) : null}

        {streamedText ? (
          <div className="rounded-md border border-border-subtle bg-elevated p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Proposed Output
              </span>
              {isStreaming ? (
                <Badge variant="warning">Streaming...</Badge>
              ) : null}
            </div>
            <pre className="whitespace-pre-wrap font-screenplay text-xs leading-relaxed text-ink-primary">
              {streamedText}
            </pre>

            {!isStreaming ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border-subtle pt-2.5">
                <Button
                  size="sm"
                  onClick={async () => {
                    await onAcceptReplace(streamedText);
                    clearOutput();
                  }}
                >
                  <Check className="h-3.5 w-3.5" />
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onInsertAppend(streamedText);
                    clearOutput();
                  }}
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Insert
                </Button>
                <Button size="sm" variant="ghost" onClick={clearOutput}>
                  <X className="h-3.5 w-3.5" />
                  Discard
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-ink-muted">
            Select a quick action above or ask Copilot about your active scene.
            Context is strictly scoped to this scene, adjacent scenes, and
            linked Story Bible entities.
          </p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!prompt.trim()) return;
          const next = prompt.trim();
          setPrompt("");
          void runAction("chat", next);
        }}
        className="border-t border-border-subtle p-3"
      >
        <Textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask Copilot to tighten a beat or rewrite a line..."
          disabled={!sceneId || isStreaming}
        />
        <div className="mt-2 flex justify-end gap-2">
          {isStreaming ? (
            <Button type="button" variant="danger" size="sm" onClick={handleStop}>
              <Square className="h-3 w-3" />
              Stop
            </Button>
          ) : (
            <Button
              type="submit"
              size="sm"
              disabled={!sceneId || !prompt.trim()}
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </Button>
          )}
        </div>
      </form>
    </aside>
  );
}
