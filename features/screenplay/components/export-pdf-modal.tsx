"use client";

import * as React from "react";
import { Download, FileJson, FileText } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui";

export interface ExportPdfModalProps {
  projectId: string;
  scriptId: string;
  scriptTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExportPdfModal({
  projectId,
  scriptId,
  scriptTitle,
  open,
  onOpenChange,
}: ExportPdfModalProps) {
  const [includeTitlePage, setIncludeTitlePage] = React.useState(true);
  const [includeSceneNumbers, setIncludeSceneNumbers] = React.useState(false);
  const [includeAvatars, setIncludeAvatars] = React.useState(false);
  const [includeNotes, setIncludeNotes] = React.useState(false);
  const [includeHeadings, setIncludeHeadings] = React.useState(true);
  const [includeShots, setIncludeShots] = React.useState(true);
  const [includeTransitions, setIncludeTransitions] = React.useState(true);
  const [includeParentheticals, setIncludeParentheticals] = React.useState(true);
  const [isExporting, setIsExporting] = React.useState(false);
  const [isExportingJson, setIsExportingJson] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleExportJson() {
    setIsExportingJson(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/backup/export`, {
        method: "POST",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Failed to export script JSON.");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${scriptTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "screenplay"}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "JSON export failed");
    } finally {
      setIsExportingJson(false);
    }
  }

  async function handleExport() {
    setIsExporting(true);
    setError(null);
    try {
      const res = await fetch("/api/export/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scriptId,
          includeTitlePage,
          includeSceneNumbers,
          includeAvatars,
          includeNotes,
          includeHeadings,
          includeShots,
          includeTransitions,
          includeParentheticals,
        }),
      });
      if (!res.ok) {
        throw new Error("Failed to generate screenplay PDF.");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${scriptTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "screenplay"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-accent-ink" />
            <DialogTitle>Export Screenplay</DialogTitle>
          </div>
          <DialogDescription>
            Download a print-ready US Letter PDF or export the full script &amp;
            project as a re-importable JSON file.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-5 space-y-3">
          <label className="flex items-center gap-2.5 text-sm text-ink-primary cursor-pointer">
            <input
              type="checkbox"
              checked={includeTitlePage}
              onChange={(e) => setIncludeTitlePage(e.target.checked)}
              className="h-4 w-4 accent-accent-ink"
            />
            <span>Include Title Page</span>
          </label>

          <label className="flex items-center gap-2.5 text-sm text-ink-primary cursor-pointer">
            <input
              type="checkbox"
              checked={includeSceneNumbers}
              onChange={(e) => setIncludeSceneNumbers(e.target.checked)}
              className="h-4 w-4 accent-accent-ink"
            />
            <span>Include Scene Numbers</span>
          </label>

          <label className="flex items-center gap-2.5 text-sm text-ink-primary cursor-pointer">
            <input
              type="checkbox"
              checked={includeAvatars}
              onChange={(e) => setIncludeAvatars(e.target.checked)}
              className="h-4 w-4 accent-accent-ink"
            />
            <span>Include Character &amp; Location Avatar Images</span>
          </label>

          <div className="border-t border-border-subtle pt-3">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Script Elements to Include
            </p>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center gap-2 text-xs text-ink-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeNotes}
                  onChange={(e) => setIncludeNotes(e.target.checked)}
                  className="h-3.5 w-3.5 accent-accent-ink"
                />
                <span>Writer Notes (//)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-ink-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeHeadings}
                  onChange={(e) => setIncludeHeadings(e.target.checked)}
                  className="h-3.5 w-3.5 accent-accent-ink"
                />
                <span>Headings (# / ## / ###)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-ink-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeShots}
                  onChange={(e) => setIncludeShots(e.target.checked)}
                  className="h-3.5 w-3.5 accent-accent-ink"
                />
                <span>Shots (/shot)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-ink-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeTransitions}
                  onChange={(e) => setIncludeTransitions(e.target.checked)}
                  className="h-3.5 w-3.5 accent-accent-ink"
                />
                <span>Transitions (/cut, /fade)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-ink-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeParentheticals}
                  onChange={(e) => setIncludeParentheticals(e.target.checked)}
                  className="h-3.5 w-3.5 accent-accent-ink"
                />
                <span>Parentheticals</span>
              </label>
            </div>
          </div>

          {error ? (
            <p className="text-xs text-status-danger">{error}</p>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={isExporting || isExportingJson}
          >
            Cancel
          </Button>
          <Button
            variant="secondary"
            onClick={handleExportJson}
            disabled={isExporting || isExportingJson}
          >
            <FileJson className="h-4 w-4" />
            {isExportingJson ? "Exporting JSON..." : "Download JSON"}
          </Button>
          <Button
            onClick={handleExport}
            disabled={isExporting || isExportingJson}
          >
            <Download className="h-4 w-4" />
            {isExporting ? "Generating PDF..." : "Download PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
