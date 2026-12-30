"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Download, FileCode, FileJson, FileText } from "lucide-react";
import { Button } from "@/components/ui";

export function ExportCenter({ projectId }: { projectId: string }) {
  const [busyFormat, setBusyFormat] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const { data: primaryScript } = useQuery({
    queryKey: ["project-primary-script", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/scripts`);
      if (!res.ok) return null;
      const body = (await res.json()) as {
        scripts: Array<{ id: string; title: string }>;
      };
      return body.scripts[0] ?? null;
    },
  });

  function triggerDownload(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function downloadScreenplayPdf() {
    if (!primaryScript) {
      setError("No script found for this story yet.");
      return;
    }
    setBusyFormat("pdf");
    setError(null);
    try {
      const res = await fetch("/api/export/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scriptId: primaryScript.id,
          includeTitlePage: true,
          includeSceneNumbers: true,
        }),
      });
      if (!res.ok) throw new Error("Failed to generate Screenplay PDF.");
      triggerDownload(await res.blob(), "screenplay.pdf");
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF export failed");
    } finally {
      setBusyFormat(null);
    }
  }

  async function downloadProjectJson() {
    setBusyFormat("json");
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/backup/export`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to export Project JSON.");
      triggerDownload(await res.blob(), "scriptoria-project.json");
    } catch (err) {
      setError(err instanceof Error ? err.message : "JSON export failed");
    } finally {
      setBusyFormat(null);
    }
  }

  async function downloadScriptFormat(
    endpoint: "/api/export/fountain" | "/api/export/fdx",
    key: string,
    filename: string,
  ) {
    if (!primaryScript) {
      setError("No script found for this story yet.");
      return;
    }
    setBusyFormat(key);
    setError(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scriptId: primaryScript.id }),
      });
      if (!res.ok) throw new Error(`Failed to export ${filename}.`);
      triggerDownload(await res.blob(), filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusyFormat(null);
    }
  }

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
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/exports/extended`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format }),
      });
      if (!res.ok) throw new Error("Export failed");
      triggerDownload(await res.blob(), filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusyFormat(null);
    }
  }

  const cards: Array<{
    key: string;
    title: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    onDownload: () => Promise<void>;
  }> = [
    {
      key: "pdf",
      title: "Screenplay PDF (Print-Ready)",
      description:
        "Industry-standard US Letter 12pt Courier PDF with title page and scene numbers.",
      icon: FileText,
      onDownload: downloadScreenplayPdf,
    },
    {
      key: "json",
      title: "Full Project JSON (Re-Importable)",
      description:
        "Complete JSON backup of scripts, acts, sequences, scenes, and Story Bible — importable on the home page.",
      icon: FileJson,
      onDownload: downloadProjectJson,
    },
    {
      key: "fountain",
      title: "Fountain (.fountain)",
      description: "Plain-text Fountain screenplay markup for universal tools.",
      icon: FileCode,
      onDownload: () =>
        downloadScriptFormat(
          "/api/export/fountain",
          "fountain",
          "screenplay.fountain",
        ),
    },
    {
      key: "fdx",
      title: "Final Draft (.fdx)",
      description: "Industry-standard Final Draft XML format.",
      icon: FileCode,
      onDownload: () =>
        downloadScriptFormat("/api/export/fdx", "fdx", "screenplay.fdx"),
    },
    {
      key: "docx",
      title: "Screenplay DOCX",
      description:
        "Word-compatible screenplay document with Courier Prime formatting.",
      icon: FileText,
      onDownload: () => downloadExtended("docx", "screenplay.docx"),
    },
    {
      key: "txt",
      title: "Screenplay Plain Text (.txt)",
      description:
        "Clean plain-text screenplay export for universal compatibility.",
      icon: FileCode,
      onDownload: () => downloadExtended("txt", "screenplay.txt"),
    },
    {
      key: "character_bible_pdf",
      title: "Character Bible PDF",
      description: "Complete character profiles, motivations, arcs, and bios.",
      icon: BookOpen,
      onDownload: () =>
        downloadExtended("character_bible_pdf", "character-bible.pdf"),
    },
    {
      key: "location_bible_pdf",
      title: "Location Bible PDF",
      description: "All story locations, INT/EXT tags, and atmosphere notes.",
      icon: BookOpen,
      onDownload: () =>
        downloadExtended("location_bible_pdf", "location-bible.pdf"),
    },
    {
      key: "movie_bible_pdf",
      title: "Complete Movie Bible PDF",
      description:
        "Master pitch & story bible combining logline, cast, and locations.",
      icon: BookOpen,
      onDownload: () =>
        downloadExtended("movie_bible_pdf", "movie-bible.pdf"),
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
          Export your screenplay as PDF, JSON, Fountain, Final Draft, DOCX, TXT,
          or Story Bible PDFs.
        </p>
      </div>

      {error ? (
        <div className="rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-2.5 text-xs text-status-danger">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className="flex flex-col justify-between space-y-4 rounded-lg border border-border-subtle bg-elevated p-5"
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
                  onClick={() => void card.onDownload()}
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
