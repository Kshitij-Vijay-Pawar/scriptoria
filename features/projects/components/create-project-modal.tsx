"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileJson, FilePlus2, Upload } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Textarea,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  createProjectSchema,
  type CreateProjectInput,
} from "@/lib/validators/project";
import {
  useCreateProject,
  useImportProjectJson,
} from "../hooks/use-projects";

export type CreateProjectMode = "blank" | "import";

export interface CreateProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: CreateProjectMode;
}

interface ParsedImportPreview {
  title: string;
  scriptCount: number;
  sceneCount: number;
  raw: unknown;
}

function parseScriptJsonPreview(text: string): {
  preview?: ParsedImportPreview;
  error?: string;
} {
  try {
    const parsed = JSON.parse(text) as {
      project?: { title?: string };
      scripts?: Array<{
        acts?: Array<{
          sequences?: Array<{
            scenes?: unknown[];
          }>;
        }>;
      }>;
    };

    if (!parsed || typeof parsed !== "object" || !parsed.project?.title) {
      return {
        error:
          'Invalid Scriptoria JSON: missing "project.title". Export a JSON file from Scriptoria to use this format.',
      };
    }

    const scriptsList = Array.isArray(parsed.scripts) ? parsed.scripts : [];
    let sceneCount = 0;
    for (const sc of scriptsList) {
      for (const act of sc.acts ?? []) {
        for (const seq of act.sequences ?? []) {
          sceneCount += (seq.scenes ?? []).length;
        }
      }
    }

    return {
      preview: {
        title: parsed.project.title,
        scriptCount: scriptsList.length,
        sceneCount,
        raw: parsed,
      },
    };
  } catch {
    return { error: "Could not parse JSON file. Please check the file syntax." };
  }
}

export function CreateProjectModal({
  open,
  onOpenChange,
  initialMode = "blank",
}: CreateProjectModalProps) {
  const router = useRouter();
  const createMutation = useCreateProject();
  const importMutation = useImportProjectJson();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = React.useState<CreateProjectMode>(initialMode);
  const [jsonText, setJsonText] = React.useState("");
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [importError, setImportError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setImportError(null);
    }
  }, [open, initialMode]);

  const parsedPreview = React.useMemo(() => {
    if (!jsonText.trim()) return null;
    return parseScriptJsonPreview(jsonText);
  }, [jsonText]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      title: "",
      logline: "",
      genre: "",
      format: "feature" as const,
    },
  });

  async function onSubmitBlank(values: CreateProjectInput) {
    await createMutation.mutateAsync(values);
    reset();
    onOpenChange(false);
  }

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setJsonText(reader.result);
      }
    };
    reader.onerror = () => {
      setImportError("Failed to read the selected file.");
    };
    reader.readAsText(file);
  }

  async function handleImportSubmit(e: React.FormEvent) {
    e.preventDefault();
    setImportError(null);

    if (!jsonText.trim()) {
      setImportError("Select a .json file or paste exported JSON first.");
      return;
    }

    const result = parseScriptJsonPreview(jsonText);
    if (result.error || !result.preview) {
      setImportError(result.error ?? "Invalid JSON file.");
      return;
    }

    try {
      const imported = await importMutation.mutateAsync(result.preview.raw);
      setJsonText("");
      setFileName(null);
      onOpenChange(false);
      router.push(`/studio/${imported.projectId}/write`);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Failed to import project JSON.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {mode === "blank"
              ? "New Blank Project"
              : "Import Project from JSON"}
          </DialogTitle>
          <DialogDescription>
            {mode === "blank"
              ? "Start a fresh private workspace for your script, Story Bible, and story publishing."
              : "Upload or paste a Scriptoria .json export to import its scripts, acts, sequences, scenes, and Story Bible."}
          </DialogDescription>
        </DialogHeader>

        {/* Mode Switcher: Blank Project vs Import JSON */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-md border border-border-subtle bg-surface p-1">
          <button
            type="button"
            onClick={() => setMode("blank")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              mode === "blank"
                ? "bg-elevated text-ink-primary shadow-2xs"
                : "text-ink-secondary hover:text-ink-primary",
            )}
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Blank Project</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("import")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              mode === "import"
                ? "bg-elevated text-ink-primary shadow-2xs"
                : "text-ink-secondary hover:text-ink-primary",
            )}
          >
            <FileJson className="h-3.5 w-3.5" />
            <span>Import JSON</span>
          </button>
        </div>

        {mode === "blank" ? (
          <form onSubmit={handleSubmit(onSubmitBlank)} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="project-title"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Title
              </label>
              <Input
                id="project-title"
                placeholder="The Last Projectionist"
                {...register("title")}
              />
              {errors.title ? (
                <p className="mt-1 text-xs text-status-danger">
                  {errors.title.message}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="project-format"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Format
                </label>
                <select
                  id="project-format"
                  className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 py-1.5 text-sm text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                  {...register("format")}
                >
                  <option value="feature">Feature Film</option>
                  <option value="short">Short Film</option>
                  <option value="series">Series</option>
                  <option value="pilot">TV Pilot</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="project-genre"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Genre
                </label>
                <Input
                  id="project-genre"
                  placeholder="Drama, Sci-Fi, Noir..."
                  {...register("genre")}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="project-logline"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Logline
              </label>
              <Textarea
                id="project-logline"
                rows={3}
                placeholder="A one-sentence hook capturing your protagonist, conflict, and stakes..."
                {...register("logline")}
              />
              {errors.logline ? (
                <p className="mt-1 text-xs text-status-danger">
                  {errors.logline.message}
                </p>
              ) : null}
            </div>

            {createMutation.error ? (
              <p className="text-xs text-status-danger">
                {createMutation.error.message}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Creating..." : "Create Project"}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={handleImportSubmit} className="mt-4 space-y-4">
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border-strong bg-surface/60 px-4 py-6 text-center transition-colors hover:border-accent-ink hover:bg-surface cursor-pointer"
              >
                <Upload className="h-5 w-5 text-accent-ink" />
                <span className="text-xs font-medium text-ink-primary">
                  {fileName
                    ? `Selected: ${fileName}`
                    : "Choose a Scriptoria .json file"}
                </span>
                <span className="text-[11px] text-ink-muted">
                  Exports from the editor Export menu are directly supported
                </span>
              </button>
            </div>

            <div>
              <label
                htmlFor="import-json-text"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Or paste JSON directly
              </label>
              <Textarea
                id="import-json-text"
                rows={4}
                value={jsonText}
                onChange={(e) => {
                  setJsonText(e.target.value);
                  setImportError(null);
                }}
                placeholder='{"schemaVersion": 1, "project": { "title": "..." }, "scripts": [...]}'
                className="font-mono text-xs"
              />
            </div>

            {parsedPreview?.preview ? (
              <div className="rounded-md border border-border-subtle bg-surface px-3 py-2 text-xs text-ink-secondary">
                Ready to import{" "}
                <span className="font-medium text-ink-primary">
                  {parsedPreview.preview.title}
                </span>{" "}
                ({parsedPreview.preview.scriptCount} script
                {parsedPreview.preview.scriptCount === 1 ? "" : "s"},{" "}
                {parsedPreview.preview.sceneCount} scene
                {parsedPreview.preview.sceneCount === 1 ? "" : "s"}).
              </div>
            ) : parsedPreview?.error ? (
              <p className="text-xs text-status-danger">{parsedPreview.error}</p>
            ) : null}

            {importError ? (
              <p className="text-xs text-status-danger">{importError}</p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => onOpenChange(false)}
                disabled={importMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  importMutation.isPending || !parsedPreview?.preview
                }
              >
                <Upload className="h-4 w-4" />
                {importMutation.isPending ? "Importing..." : "Import Project"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
