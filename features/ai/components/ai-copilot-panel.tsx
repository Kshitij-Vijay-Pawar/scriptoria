"use client";

import * as React from "react";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  FileInput,
  History,
  Loader2,
  MessageSquarePlus,
  Plus,
  Replace,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { useCopilotStore } from "@/stores/copilot-store";

export interface AICopilotPanelProps {
  projectId: string;
  sceneId: string | null;
  sceneHeading: string;
  onAcceptReplace: (text: string) => Promise<void>;
  onInsertAppend: (text: string) => void;
}

interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
  createdAt?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt?: string;
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms) || ms < 0) return "just now";
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function AICopilotPanel({
  projectId,
  sceneId,
  sceneHeading,
  onAcceptReplace,
  onInsertAppend,
}: AICopilotPanelProps) {
  const isStreaming = useCopilotStore((s) => s.isStreaming);
  const error = useCopilotStore((s) => s.error);
  const conversationId = useCopilotStore((s) => s.conversationId);
  const startStream = useCopilotStore((s) => s.startStream);
  const appendChunk = useCopilotStore((s) => s.appendChunk);
  const setConversationId = useCopilotStore((s) => s.setConversationId);
  const finishStream = useCopilotStore((s) => s.finishStream);
  const setError = useCopilotStore((s) => s.setError);
  const clearOutput = useCopilotStore((s) => s.clearOutput);

  const [conversations, setConversations] = React.useState<ConversationSummary[]>([]);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [loadingConversations, setLoadingConversations] = React.useState(false);
  const [loadingMessages, setLoadingMessages] = React.useState(false);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [prompt, setPrompt] = React.useState("");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [appliedId, setAppliedId] = React.useState<string | null>(null);

  const abortRef = React.useRef<AbortController | null>(null);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const dropdownRef = React.useRef<HTMLDivElement | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const fetchConversations = React.useCallback(async () => {
    setLoadingConversations(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/conversations`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { conversations?: ConversationSummary[] };
      setConversations(data.conversations ?? []);
    } catch {
      // ignore background list errors
    } finally {
      setLoadingConversations(false);
    }
  }, [projectId]);

  const loadConversationMessages = React.useCallback(
    async (convId: string) => {
      setLoadingMessages(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/projects/${projectId}/conversations/${convId}/messages`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          setMessages([]);
          return;
        }
        const data = (await res.json()) as { messages?: ChatMessage[] };
        setMessages(
          (data.messages ?? []).filter(
            (m) => m.role === "user" || m.role === "assistant",
          ),
        );
      } catch {
        setMessages([]);
      } finally {
        setLoadingMessages(false);
      }
    },
    [projectId, setError],
  );

  React.useEffect(() => {
    void fetchConversations();
  }, [fetchConversations]);

  const initialLoadedRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!conversationId) {
      initialLoadedRef.current = null;
      return;
    }
    if (isStreaming || initialLoadedRef.current === conversationId) return;
    if (messages.length > 0) {
      initialLoadedRef.current = conversationId;
      return;
    }
    initialLoadedRef.current = conversationId;
    void loadConversationMessages(conversationId);
  }, [conversationId, isStreaming, messages.length, loadConversationMessages]);

  React.useEffect(() => {
    if (!historyOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setHistoryOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [historyOpen]);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, isStreaming]);

  function handleNewChat() {
    abortRef.current?.abort();
    clearOutput();
    setConversationId(null);
    setMessages([]);
    setHistoryOpen(false);
    setError(null);
    textareaRef.current?.focus();
  }

  async function handleSelectConversation(convId: string) {
    abortRef.current?.abort();
    clearOutput();
    setConversationId(convId);
    setHistoryOpen(false);
    await loadConversationMessages(convId);
  }

  async function handleDeleteConversation(
    convId: string,
    e?: React.MouseEvent,
  ) {
    e?.stopPropagation();
    try {
      const res = await fetch(`/api/projects/${projectId}/conversations`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: convId }),
      });
      if (!res.ok) return;
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (conversationId === convId) {
        setConversationId(null);
        setMessages([]);
        clearOutput();
      }
    } catch {
      // ignore
    }
  }

  async function handleSend(text?: string) {
    const content = (text ?? prompt).trim();
    if (!content || !sceneId || isStreaming) return;

    setPrompt("");
    setError(null);

    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now() + 1}`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content },
      { id: assistantMsgId, role: "assistant", content: "" },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    startStream("chat");

    try {
      const res = await fetch("/api/ai/copilot/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          projectId,
          sceneId,
          conversationId: conversationId ?? undefined,
          actionType: "chat",
          prompt: content,
        }),
      });

      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        const msg = body.error || `Copilot request failed (${res.status})`;
        setError(msg);
        setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
        return;
      }

      const convHeader = res.headers.get("X-Conversation-Id");
      if (convHeader && convHeader !== conversationId) {
        setConversationId(convHeader);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        accumulated += chunk;
        appendChunk(chunk);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, content: accumulated } : m,
          ),
        );
      }

      finishStream();
      void fetchConversations();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        finishStream();
        return;
      }
      setError(err instanceof Error ? err.message : "Streaming interrupted");
      setMessages((prev) =>
        prev.filter((m) => m.id !== assistantMsgId || m.content.trim().length > 0),
      );
    } finally {
      abortRef.current = null;
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  async function handleCopy(msgId: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(msgId);
      setTimeout(() => setCopiedId((curr) => (curr === msgId ? null : curr)), 1600);
    } catch {
      // ignore clipboard errors
    }
  }

  const activeConversation = conversations.find((c) => c.id === conversationId);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      {/* Top Chat Switcher Bar */}
      <div className="flex items-center justify-between gap-1.5 border-b border-border-subtle px-3 py-2">
        <div ref={dropdownRef} className="relative min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              setHistoryOpen((v) => !v);
              if (!historyOpen) void fetchConversations();
            }}
            className="flex max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-xs font-medium text-ink-primary transition-colors hover:bg-elevated"
            title="Switch conversation"
          >
            <History className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
            <span className="truncate">
              {activeConversation ? activeConversation.title : "New chat"}
            </span>
            <ChevronDown className="h-3 w-3 shrink-0 text-ink-muted" />
          </button>

          {historyOpen ? (
            <div className="absolute left-0 top-full z-30 mt-1 w-72 rounded-lg border border-border-subtle bg-surface shadow-lg">
              <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2">
                <span className="text-[11px] font-medium text-ink-secondary">
                  Recent chats
                </span>
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-accent-primary hover:bg-elevated"
                >
                  <Plus className="h-3 w-3" />
                  New
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto p-1">
                {loadingConversations && conversations.length === 0 ? (
                  <div className="flex items-center justify-center py-6 text-xs text-ink-muted">
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Loading chats...
                  </div>
                ) : conversations.length === 0 ? (
                  <div className="px-3 py-5 text-center text-xs text-ink-muted">
                    No previous chats yet.
                  </div>
                ) : (
                  conversations.map((conv) => {
                    const isActive = conv.id === conversationId;
                    return (
                      <div
                        key={conv.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => void handleSelectConversation(conv.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            void handleSelectConversation(conv.id);
                          }
                        }}
                        className={`group flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                          isActive
                            ? "bg-elevated font-medium text-ink-primary"
                            : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate">{conv.title}</div>
                          <div className="text-[10px] text-ink-muted">
                            {formatRelativeTime(conv.updatedAt)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => void handleDeleteConversation(conv.id, e)}
                          className="rounded p-1 text-ink-muted opacity-0 transition-opacity hover:bg-status-danger/10 hover:text-status-danger group-hover:opacity-100"
                          title="Delete chat"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="border-t border-border-subtle px-3 py-1.5 text-[10px] text-ink-muted">
                Chats older than 15 days are automatically deleted.
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={handleNewChat}
            className="rounded-md p-1.5 text-ink-secondary transition-colors hover:bg-elevated hover:text-ink-primary"
            title="New chat"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
          </button>
          {conversationId ? (
            <button
              type="button"
              onClick={() => void handleDeleteConversation(conversationId)}
              className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-status-danger/10 hover:text-status-danger"
              title="Delete current chat"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Subtle Active Scene Context Strip */}
      <div className="flex items-center justify-between border-b border-border-subtle/70 bg-elevated/30 px-3.5 py-1.5 text-[11px] text-ink-muted">
        <span className="shrink-0">Scene</span>
        <span className="ml-2 truncate font-medium text-ink-secondary">
          {sceneHeading || "No scene selected"}
        </span>
      </div>

      {/* Conversation Thread */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-3.5 py-4">
        {error ? (
          <div className="flex items-start justify-between gap-2 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-xs text-status-danger">
            <span className="leading-relaxed">{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="shrink-0 rounded p-0.5 hover:bg-status-danger/15"
              title="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {loadingMessages ? (
          <div className="flex items-center justify-center py-12 text-xs text-ink-muted">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading conversation...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 py-10 text-center">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-ink-secondary">
              <Sparkles className="h-4 w-4" />
            </div>
            <p className="text-sm font-medium text-ink-primary">
              What are we writing today?
            </p>
            <p className="mt-1.5 max-w-[240px] text-xs leading-relaxed text-ink-muted">
              Ask Copilot to brainstorm beats, sharpen dialogue, rewrite lines, or
              check continuity for your active scene.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isLastAssistant =
              msg.role === "assistant" && idx === messages.length - 1;
            const showStreamingIndicator = isLastAssistant && isStreaming;

            if (msg.role === "user") {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] rounded-xl border border-border-subtle bg-elevated px-3 py-2 text-xs leading-relaxed text-ink-primary whitespace-pre-wrap">
                    {msg.content}
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                  <Sparkles className="h-3 w-3 text-accent-primary" />
                  <span>Copilot</span>
                  {showStreamingIndicator ? (
                    <span className="ml-1 inline-flex items-center gap-1 text-[10px] text-ink-muted">
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                      Thinking...
                    </span>
                  ) : null}
                </div>

                <div className="text-xs leading-relaxed text-ink-primary whitespace-pre-wrap">
                  {msg.content || (showStreamingIndicator ? "…" : "")}
                </div>

                {!showStreamingIndicator && msg.content.trim().length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopy(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-ink-muted transition-colors hover:bg-elevated hover:text-ink-primary"
                      title="Copy response"
                    >
                      {copiedId === msg.id ? (
                        <Check className="h-3 w-3 text-status-success" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedId === msg.id ? "Copied" : "Copy"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onInsertAppend(msg.content);
                        setAppliedId(`append-${msg.id}`);
                        setTimeout(
                          () =>
                            setAppliedId((curr) =>
                              curr === `append-${msg.id}` ? null : curr,
                            ),
                          1600,
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-ink-muted transition-colors hover:bg-elevated hover:text-ink-primary"
                      title="Append to end of active scene"
                    >
                      {appliedId === `append-${msg.id}` ? (
                        <Check className="h-3 w-3 text-status-success" />
                      ) : (
                        <FileInput className="h-3 w-3" />
                      )}
                      {appliedId === `append-${msg.id}` ? "Appended" : "Append"}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onAcceptReplace(msg.content);
                        setAppliedId(`replace-${msg.id}`);
                        setTimeout(
                          () =>
                            setAppliedId((curr) =>
                              curr === `replace-${msg.id}` ? null : curr,
                            ),
                          1600,
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-ink-muted transition-colors hover:bg-elevated hover:text-ink-primary"
                      title="Replace active scene content"
                    >
                      {appliedId === `replace-${msg.id}` ? (
                        <Check className="h-3 w-3 text-status-success" />
                      ) : (
                        <Replace className="h-3 w-3" />
                      )}
                      {appliedId === `replace-${msg.id}` ? "Replaced" : "Replace"}
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {/* Antigravity-style Bottom Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="border-t border-border-subtle p-3"
      >
        <div className="rounded-xl border border-border-subtle bg-elevated/50 transition-colors focus-within:border-accent-primary/60 focus-within:bg-surface">
          <textarea
            ref={textareaRef}
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={
              sceneId
                ? "Ask Copilot anything... (Enter to send)"
                : "Select a scene to start chatting..."
            }
            disabled={!sceneId || isStreaming}
            className="w-full resize-none bg-transparent px-3 pt-2.5 pb-1 text-xs leading-relaxed text-ink-primary placeholder:text-ink-muted focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />
          <div className="flex items-center justify-between px-2.5 pb-2 pt-1">
            <span className="text-[10px] text-ink-muted">
              Shift+Enter for new line
            </span>
            {isStreaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-status-danger px-2.5 text-[11px] font-medium text-white transition-opacity hover:opacity-90"
                title="Stop generating"
              >
                <Square className="h-2.5 w-2.5 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="submit"
                disabled={!sceneId || !prompt.trim()}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-ink-primary text-surface transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
                title="Send message"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
