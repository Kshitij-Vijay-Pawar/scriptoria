export type DiffHunkStatus = "pending" | "accepted" | "rejected";

export interface DiffHunk {
  id: string;
  previousText: string;
  newText: string;
  kind: "unchanged" | "modified" | "added" | "removed";
  status: DiffHunkStatus;
}

/**
 * Computes line-level Previous vs. New diff hunks for AI text review.
 * Unchanged lines are auto-resolved; changed/added/removed hunks start as
 * `pending` so AI never overwrites writer text without explicit confirmation.
 */
export function computeTextDiffHunks(
  previousText: string,
  newText: string,
): DiffHunk[] {
  const prevLines = previousText.split("\n");
  const nextLines = newText.split("\n");
  const maxLen = Math.max(prevLines.length, nextLines.length);
  const hunks: DiffHunk[] = [];

  for (let i = 0; i < maxLen; i += 1) {
    const prev = prevLines[i];
    const next = nextLines[i];

    if (prev === next && prev !== undefined) {
      hunks.push({
        id: `hunk-${i}`,
        previousText: prev,
        newText: next,
        kind: "unchanged",
        status: "accepted",
      });
    } else if (prev !== undefined && next !== undefined) {
      hunks.push({
        id: `hunk-${i}`,
        previousText: prev,
        newText: next,
        kind: "modified",
        status: "pending",
      });
    } else if (prev === undefined && next !== undefined) {
      hunks.push({
        id: `hunk-${i}`,
        previousText: "",
        newText: next,
        kind: "added",
        status: "pending",
      });
    } else if (prev !== undefined && next === undefined) {
      hunks.push({
        id: `hunk-${i}`,
        previousText: prev,
        newText: "",
        kind: "removed",
        status: "pending",
      });
    }
  }

  return hunks;
}

export function resolveAllHunks(
  hunks: DiffHunk[],
  decision: "accepted" | "rejected",
): DiffHunk[] {
  return hunks.map((h) =>
    h.kind === "unchanged" ? h : { ...h, status: decision },
  );
}

/**
 * Reconstructs the final text from resolved hunks:
 * - `accepted` uses `newText` (omitted if `removed`)
 * - `rejected` or `pending` preserves `previousText` (non-destructive)
 */
export function applyResolvedHunks(hunks: DiffHunk[]): string {
  const lines: string[] = [];

  for (const h of hunks) {
    if (h.kind === "unchanged") {
      lines.push(h.previousText);
      continue;
    }

    if (h.status === "accepted") {
      if (h.kind !== "removed") {
        lines.push(h.newText);
      }
    } else {
      if (h.kind !== "added") {
        lines.push(h.previousText);
      }
    }
  }

  return lines.join("\n");
}
