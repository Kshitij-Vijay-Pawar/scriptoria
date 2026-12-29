import type { JSONContent } from "@tiptap/react";
import type { SaveStatus } from "./types";

export interface SceneSavePayload {
  sceneId: string;
  heading: string;
  screenplayBlocks: JSONContent;
  expectedVersion: number;
}

export type SceneSaveTransportResult =
  | { ok: true; version: number; updatedAt: string }
  | { ok: false; conflict: true; latestVersion: number; latestHeading: string; latestBlocks: JSONContent }
  | { ok: false; conflict?: false; offline?: boolean; error: string };

export type SceneSaveTransport = (
  payload: SceneSavePayload,
) => Promise<SceneSaveTransportResult>;

interface QueueEntry {
  inFlight: boolean;
  pending: SceneSavePayload | null;
  currentVersion: number;
}

/**
 * Per-scene save queue ensuring at most one in-flight PATCH per scene.
 * Newer edits coalesce into the next queued payload so out-of-order writes
 * never overwrite newer content.
 */
export class PerSceneSaveQueue {
  private entries = new Map<string, QueueEntry>();
  private transport: SceneSaveTransport;
  private onStatusChange?: (
    sceneId: string,
    status: SaveStatus,
    meta?: { version?: number; savedAt?: string; conflict?: SceneSaveTransportResult },
  ) => void;

  constructor(
    transport: SceneSaveTransport,
    onStatusChange?: (
      sceneId: string,
      status: SaveStatus,
      meta?: { version?: number; savedAt?: string; conflict?: SceneSaveTransportResult },
    ) => void,
  ) {
    this.transport = transport;
    this.onStatusChange = onStatusChange;
  }

  enqueue(payload: SceneSavePayload): Promise<void> {
    const existing = this.entries.get(payload.sceneId) ?? {
      inFlight: false,
      pending: null,
      currentVersion: payload.expectedVersion,
    };

    existing.pending = {
      ...payload,
      expectedVersion: existing.inFlight
        ? existing.currentVersion
        : payload.expectedVersion,
    };
    this.entries.set(payload.sceneId, existing);

    if (existing.inFlight) {
      return Promise.resolve();
    }

    return this.drain(payload.sceneId);
  }

  private async drain(sceneId: string): Promise<void> {
    const entry = this.entries.get(sceneId);
    if (!entry || entry.inFlight || !entry.pending) return;

    entry.inFlight = true;

    while (entry.pending) {
      const next = entry.pending;
      entry.pending = null;
      const payloadToSend: SceneSavePayload = {
        ...next,
        expectedVersion: Math.max(next.expectedVersion, entry.currentVersion),
      };

      this.onStatusChange?.(sceneId, "saving");

      const result = await this.transport(payloadToSend);
      if (result.ok) {
        entry.currentVersion = result.version;
        this.onStatusChange?.(sceneId, "saved", {
          version: result.version,
          savedAt: result.updatedAt,
        });
      } else if (result.conflict) {
        // Stop draining on conflict so user can resolve safely
        entry.pending = null;
        this.onStatusChange?.(sceneId, "conflict", { conflict: result });
        break;
      } else if (result.offline) {
        entry.pending = null;
        this.onStatusChange?.(sceneId, "offline");
        break;
      } else {
        entry.pending = null;
        this.onStatusChange?.(sceneId, "error");
        break;
      }
    }

    entry.inFlight = false;
  }
}
