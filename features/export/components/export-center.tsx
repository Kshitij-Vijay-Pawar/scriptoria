"use client";

import * as React from "react";
import { BookOpen, Download, FileCode, FileText } from "lucide-react";
import { Button } from "@/components/ui";

export function ExportCenter({ projectId }: { projectId: string }) {
  const [busyFormat, setBusyFormat] = React.useState<string | null>(null);

  async function downloadExtended(
    format:
      | "txt"
      | "docx"
      | "character_bible_pdf"
      | "location_bible_pdf"
      | "movie_bible_pdf",
    filename: string,
  ) {
    setBusyFormat(format);
    try {
      const res = await fetch(`/api/projects/${projectId}/exports/extended`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format }),
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusyFormat(null);
    }
  }

  const cards: Array<{
    key:
      | "txt"
      | "docx"
      | "character_bible_pdf"
      | "location_bible_pdf"
      | "movie_bible_pdf";
    title: string;
    description: string;
    filename: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: "docx",
      title: "Screenplay DOCX",
      description: "Word-compatible screenplay document with Courier Prime formatting.",
      filename: "screenplay.docx",
      icon: FileText,
    },
    {
      key: "txt",
      title: "Screenplay Plain Text (.txt)",
      description: "Clean plain-text screenplay export for universal compatibility.",
      filename: "screenplay.txt",
      icon: FileCode,
    },
    {
      key: "character_bible_pdf",
      title: "Character Bible PDF",
      description: "Complete character profiles, motivations, arcs, and bios.",
      filename: "character-bible.pdf",
      icon: BookOpen,
    },
    {
      key: "location_bible_pdf",
      title: "Location Bible PDF",
      description: "All story locations, INT/EXT tags, and atmosphere notes.",
      filename: "location-bible.pdf",
      icon: BookOpen,
    },
    {
      key: "movie_bible_pdf",
      title: "Complete Movie Bible PDF",
      description: "Master pitch & production bible combining logline, cast, and locations.",
      filename: "movie-bible.pdf",
      icon: BookOpen,
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-border-subtle pb-4">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          Management &amp; Portability
        </p>
        <h1 className="font-serif text-3xl text-ink-primary">Export Center</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Export your screenplay, Character Bible, Location Bible, and Complete Movie Bible in open formats.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className="flex flex-col justify-between rounded-lg border border-border-subtle bg-elevated p-5 space-y-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-ink-primary">
                  <Icon className="h-4 w-4 text-accent-ink" />
                  <h2 className="font-medium">{card.title}</h2>
                </div>
                <p className="text-xs text-ink-secondary">{card.description}</p>
              </div>
              <div>
                <Button
                  size="sm"
                  disabled={busyFormat !== null}
                  onClick={() => downloadExtended(card.key, card.filename)}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {busyFormat === card.key ? "Generating..." : "Download"}
                  </span>
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
