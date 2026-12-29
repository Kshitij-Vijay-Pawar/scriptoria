"use client";

import * as React from "react";
import { Download, FileText } from "lucide-react";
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
  scriptId: string;
  scriptTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExportPdfModal({
  scriptId,
  scriptTitle,
  open,
  onOpenChange,
}: ExportPdfModalProps) {
  const [includeTitlePage, setIncludeTitlePage] = React.useState(true);
  const [includeSceneNumbers, setIncludeSceneNumbers] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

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
            <DialogTitle>Export Print-Ready PDF</DialogTitle>
          </div>
          <DialogDescription>
            Formatted to industry-standard US Letter (8.5&quot; × 11&quot;),
            12pt Courier, 1.5&quot; left margin, and automatic dialogue
            continuation.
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

          {error ? (
            <p className="text-xs text-status-danger">{error}</p>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={isExporting}
          >
            Cancel
          </Button>
          <Button onClick={handleExport} disabled={isExporting}>
            <Download className="h-4 w-4" />
            {isExporting ? "Generating PDF..." : "Download PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
