"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  Eye,
  Lightbulb,
  MessageSquare,
  Pin,
  Plus,
  Send,
} from "lucide-react";
import { Badge, Button, Input, Textarea } from "@/components/ui";
import type {
  AiConversation,
  AiConversationCategory,
  AiMessage,
} from "@/lib/db/schema/ai";

const CATEGORIES: Array<{ value: AiConversationCategory; label: string }> = [
  { value: "general", label: "General Movie Discussion" },
  { value: "character", label: "Character Development" },
  { value: "scene", label: "Scene Development" },
  { value: "plot", label: "Plot Development" },
  { value: "dialogue", label: "Dialogue Development" },
  { value: "research", label: "Story Research" },
  { value: "ending_twists", label: "Ending & Twists" },
  { value: "continuity", label: "Continuity Analysis" },
  { value: "visual", label: "Visual Generation" },
];

export function ConversationsWorkspace({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [newTitle, setNewTitle] = React.useState("");
  const [newCategory, setNewCategory] =
    React.useState<AiConversationCategory>("general");
  const [messageInput, setMessageInput] = React.useState("");
  const [expandedContextMsgId, setExpandedContextMsgId] = React.useState<
    string | null
  >(null);

  // Inspectable Smart Context Selector toggles
  const [includeCurrentScene, setIncludeCurrentScene] = React.useState(true);
  const [includeStoryBible, setIncludeStoryBible] = React.useState(true);
  const [includeTimeline, setIncludeTimeline] = React.useState(false);
  const [includePreviousConversations, setIncludePreviousConversations] =
    React.useState(false);

  const { data: listData } = useQuery({
    queryKey: ["ai-conversations", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/conversations`);
      if (!res.ok) throw new Error("Failed to load conversations");
      return (await res.json()) as { conversations: AiConversation[] };
    },
  });

  const activeConversationId =
    selectedId ?? listData?.conversations[0]?.id ?? null;

  const { data: threadData } = useQuery({
    queryKey: ["ai-conversation-messages", projectId, activeConversationId],
    enabled: Boolean(activeConversationId),
    queryFn: async () => {
      const res = await fetch(
        `/api/projects/${projectId}/conversations/${activeConversationId}/messages`,
      );
      if (!res.ok) throw new Error("Failed to load messages");
      return (await res.json()) as {
        conversation: AiConversation;
        messages: AiMessage[];
      };
    },
  });

  const createConv = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/conversations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim() || `${newCategory.replaceAll("_", " ")} thread`,
          category: newCategory,
        }),
      });
      if (!res.ok) throw new Error("Failed to create conversation");
      return (await res.json()) as AiConversation;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["ai-conversations", projectId] });
      setSelectedId(created.id);
      setNewTitle("");
    },
  });

  const sendMsg = useMutation({
    mutationFn: async () => {
      if (!activeConversationId) return;
      const res = await fetch(
        `/api/projects/${projectId}/conversations/${activeConversationId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: messageInput,
            contextConfig: {
              includeCurrentScene,
              includeStoryBible,
              includeTimeline,
              includePreviousConversations,
            },
          }),
        },
      );
      if (!res.ok) throw new Error("Failed to send message");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["ai-conversation-messages", projectId, activeConversationId],
      });
      setMessageInput("");
    },
  });

  const toggleFlag = useMutation({
    mutationFn: async (payload: {
      messageId: string;
      isPinned?: boolean;
      isBookmarked?: boolean;
    }) => {
      if (!activeConversationId) return;
      const res = await fetch(
        `/api/projects/${projectId}/conversations/${activeConversationId}/messages`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) throw new Error("Failed to update message");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["ai-conversation-messages", projectId, activeConversationId],
      });
    },
  });

  const saveAsIdea = useMutation({
    mutationFn: async (content: string) => {
      await fetch(`/api/projects/${projectId}/ideas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: content.slice(0, 80),
          content,
          category: "ai_conversation",
        }),
      });
    },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b border-border-subtle pb-4">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          AI Studio
        </p>
        <h1 className="font-serif text-3xl text-ink-primary">
          Project AI Conversations
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Run categorized story threads with inspectable context selection and one-click promotion to Story Ideas.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-4">
          <div className="rounded-lg border border-border-subtle bg-elevated p-3 space-y-2.5">
            <p className="text-xs font-medium text-ink-primary">New Thread</p>
            <select
              className="w-full rounded-md border border-border-strong bg-canvas px-2.5 py-1.5 text-xs text-ink-primary"
              value={newCategory}
              onChange={(e) =>
                setNewCategory(e.target.value as AiConversationCategory)
              }
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <Input
              placeholder="Thread title..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <Button
              size="sm"
              className="w-full"
              disabled={createConv.isPending}
              onClick={() => createConv.mutate()}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Start Conversation</span>
            </Button>
          </div>

          <div className="space-y-1.5">
            {(listData?.conversations ?? []).map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setSelectedId(conv.id)}
                className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  conv.id === activeConversationId
                    ? "border-accent-ink bg-elevated"
                    : "border-border-subtle bg-surface hover:bg-elevated/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-ink-primary">
                    {conv.title}
                  </span>
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                </div>
                <Badge className="mt-1">
                  {CATEGORIES.find((c) => c.value === conv.category)?.label ??
                    conv.category}
                </Badge>
              </button>
            ))}
          </div>
        </aside>

        <section className="flex flex-col rounded-lg border border-border-subtle bg-elevated">
          <div className="border-b border-border-subtle bg-surface px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
              Smart Context Selector
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-ink-secondary">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeCurrentScene}
                  onChange={(e) => setIncludeCurrentScene(e.target.checked)}
                />
                <span>Current Scene</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeStoryBible}
                  onChange={(e) => setIncludeStoryBible(e.target.checked)}
                />
                <span>Story Bible</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeTimeline}
                  onChange={(e) => setIncludeTimeline(e.target.checked)}
                />
                <span>Story Timeline</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includePreviousConversations}
                  onChange={(e) =>
                    setIncludePreviousConversations(e.target.checked)
                  }
                />
                <span>Previous Conversations</span>
              </label>
            </div>
          </div>

          <div className="flex-1 space-y-4 p-4 min-h-[340px]">
            {!activeConversationId ? (
              <p className="text-sm text-ink-muted">
                Create or select a conversation thread to begin.
              </p>
            ) : (threadData?.messages ?? []).length === 0 ? (
              <p className="text-sm text-ink-muted">
                No messages yet. Ask a story question below.
              </p>
            ) : (
              (threadData?.messages ?? []).map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-lg border p-3.5 text-sm space-y-2 ${
                    msg.role === "user"
                      ? "border-border-subtle bg-canvas"
                      : "border-border-strong bg-surface"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={msg.role === "assistant" ? "ink" : "default"}>
                      {msg.role === "assistant" ? "Scriptoria AI" : "Writer"}
                    </Badge>
                    <div className="flex items-center gap-1">
                      {msg.usedContextSnapshotJson ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setExpandedContextMsgId(
                              expandedContextMsgId === msg.id ? null : msg.id,
                            )
                          }
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Context Used</span>
                        </Button>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Pin message"
                        onClick={() =>
                          toggleFlag.mutate({
                            messageId: msg.id,
                            isPinned: !msg.isPinned,
                          })
                        }
                      >
                        <Pin
                          className={`h-3.5 w-3.5 ${
                            msg.isPinned ? "text-accent-seal" : "text-ink-muted"
                          }`}
                        />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Bookmark message"
                        onClick={() =>
                          toggleFlag.mutate({
                            messageId: msg.id,
                            isBookmarked: !msg.isBookmarked,
                          })
                        }
                      >
                        <Bookmark
                          className={`h-3.5 w-3.5 ${
                            msg.isBookmarked ? "text-accent-ink" : "text-ink-muted"
                          }`}
                        />
                      </Button>
                      {msg.role === "assistant" ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => saveAsIdea.mutate(msg.content)}
                        >
                          <Lightbulb className="h-3.5 w-3.5" />
                          <span>Save Idea</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  <p className="whitespace-pre-wrap text-ink-primary">
                    {msg.content}
                  </p>

                  {expandedContextMsgId === msg.id && msg.usedContextSnapshotJson ? (
                    <div className="rounded-md border border-border-subtle bg-elevated p-2.5 text-xs text-ink-secondary space-y-1">
                      <p className="font-medium text-ink-primary">
                        Context Sent to Model (~{msg.usedContextSnapshotJson.estimatedTokens} tokens)
                      </p>
                      <p>
                        Sources:{" "}
                        {msg.usedContextSnapshotJson.sources.join(", ") || "None"}
                      </p>
                      {msg.usedContextSnapshotJson.characterNames.length > 0 ? (
                        <p>
                          Characters:{" "}
                          {msg.usedContextSnapshotJson.characterNames.join(", ")}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>

          <div className="border-t border-border-subtle p-3 flex gap-2">
            <Textarea
              rows={2}
              placeholder="Brainstorm a twist, test character motivation, or ask for dialogue options..."
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
            />
            <Button
              disabled={
                !activeConversationId || !messageInput.trim() || sendMsg.isPending
              }
              onClick={() => sendMsg.mutate()}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
