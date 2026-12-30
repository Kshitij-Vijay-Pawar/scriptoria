"use client";

import * as React from "react";
import { Keyboard, Palette, Sliders } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { useEditorStore } from "@/stores/use-editor-store";
import type { StudioTheme } from "@/lib/screenplay/types";

const THEMES: Array<{ key: StudioTheme; label: string; description: string }> = [
  {
    key: "paper",
    label: "Ink on Paper",
    description: "Warm archival paper and crisp charcoal ink.",
  },
  {
    key: "darkroom",
    label: "Darkroom",
    description: "Low-glare warm obsidian cinema dark mode.",
  },
  {
    key: "sepia",
    label: "Warm Night / Sepia",
    description: "Reduced blue light for late-night writing.",
  },
  {
    key: "high-contrast",
    label: "High-Contrast",
    description: "Accessibility-tuned crisp contrast.",
  },
];

export function EditorSettingsPanel() {
  const theme = useEditorStore((s) => s.theme);
  const setTheme = useEditorStore((s) => s.setTheme);
  const typewriterMode = useEditorStore((s) => s.typewriterMode);
  const toggleTypewriterMode = useEditorStore((s) => s.toggleTypewriterMode);
  const focusMode = useEditorStore((s) => s.focusMode);
  const toggleFocusMode = useEditorStore((s) => s.toggleFocusMode);
  const zenMode = useEditorStore((s) => s.zenMode);
  const toggleZenMode = useEditorStore((s) => s.toggleZenMode);
  const dailyWordGoal = useEditorStore((s) => s.dailyWordGoal);
  const setDailyWordGoal = useEditorStore((s) => s.setDailyWordGoal);
  const shortcuts = useEditorStore((s) => s.shortcuts);
  const setShortcut = useEditorStore((s) => s.setShortcut);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="border-b border-border-subtle pb-4">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          Writer Experience
        </p>
        <h1 className="font-serif text-3xl text-ink-primary">Editor Settings</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Customize your writing theme, distraction-free ergonomics, daily goals, and keyboard shortcuts.
        </p>
      </div>

      <section className="rounded-lg border border-border-subtle bg-elevated p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-medium text-ink-primary">
          <Palette className="h-4 w-4 text-accent-ink" />
          <span>Writing Themes</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {THEMES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTheme(t.key)}
              className={`rounded-lg border p-3.5 text-left transition-colors ${
                theme === t.key
                  ? "border-accent-ink bg-surface"
                  : "border-border-subtle bg-canvas hover:bg-surface/60"
              }`}
            >
              <p className="text-sm font-medium text-ink-primary">{t.label}</p>
              <p className="mt-0.5 text-xs text-ink-secondary">{t.description}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-border-subtle bg-elevated p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-medium text-ink-primary">
          <Sliders className="h-4 w-4 text-accent-ink" />
          <span>Flow &amp; Ergonomics</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={typewriterMode ? "primary" : "secondary"}
            onClick={toggleTypewriterMode}
          >
            Typewriter Scrolling: {typewriterMode ? "On" : "Off"}
          </Button>
          <Button
            size="sm"
            variant={focusMode ? "primary" : "secondary"}
            onClick={toggleFocusMode}
          >
            Focus Mode: {focusMode ? "On" : "Off"}
          </Button>
          <Button
            size="sm"
            variant={zenMode ? "primary" : "secondary"}
            onClick={toggleZenMode}
          >
            Zen Mode: {zenMode ? "On" : "Off"}
          </Button>
        </div>

        <div className="max-w-xs">
          <label className="mb-1 block text-xs text-ink-secondary">
            Daily Writing Goal (words)
          </label>
          <Input
            type="number"
            min={100}
            step={100}
            value={dailyWordGoal}
            onChange={(e) => setDailyWordGoal(Number(e.target.value) || 1000)}
          />
        </div>
      </section>

      <section className="rounded-lg border border-border-subtle bg-elevated p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-medium text-ink-primary">
          <Keyboard className="h-4 w-4 text-accent-ink" />
          <span>Customizable Keyboard Shortcuts</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(shortcuts).map(([action, binding]) => (
            <div
              key={action}
              className="flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-surface px-3 py-2"
            >
              <span className="text-xs font-medium text-ink-primary capitalize">
                {action.replace(/([A-Z])/g, " $1")}
              </span>
              <Input
                className="w-32 font-mono text-xs"
                value={binding}
                onChange={(e) => setShortcut(action, e.target.value)}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
