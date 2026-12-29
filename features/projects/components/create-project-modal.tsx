"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import {
  createProjectSchema,
  type CreateProjectInput,
} from "@/lib/validators/project";
import { useCreateProject } from "../hooks/use-projects";

export interface CreateProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateProjectModal({
  open,
  onOpenChange,
}: CreateProjectModalProps) {
  const createMutation = useCreateProject();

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

  async function onSubmit(values: CreateProjectInput) {
    await createMutation.mutateAsync(values);
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New Screenplay Project</DialogTitle>
          <DialogDescription>
            Create a private workspace for your script, Story Bible, and visual
            pre-production.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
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
      </DialogContent>
    </Dialog>
  );
}
