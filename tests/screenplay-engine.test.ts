import { beforeEach, describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { AuthGuardError } from "@/lib/auth/errors";
import {
  clearOfflineSceneDraft,
  loadOfflineSceneDraft,
  saveOfflineSceneDraft,
} from "@/lib/screenplay/offline-buffer";
import {
  generateScreenplayPdf,
  SCREENPLAY_PAGE_HEIGHT,
  SCREENPLAY_PAGE_WIDTH,
} from "@/lib/screenplay/pdf-export.service";
import { PerSceneSaveQueue } from "@/lib/screenplay/save-queue";
import type { ScriptTree } from "@/lib/screenplay/script.service";
import type { Scene } from "@/lib/db/schema";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const SCRIPT_ID = "33333333-3333-4333-8333-333333333333";
const ACT_ID = "44444444-4444-4444-8444-444444444444";
const SEQ_ID = "55555555-5555-4555-8555-555555555555";
const SCENE_1_ID = "66666666-6666-4666-8666-666666666661";
const SCENE_2_ID = "66666666-6666-4666-8666-666666666662";
const VERSION_1_ID = "77777777-7777-4777-8777-777777777771";

const requireAuthMock = vi.fn();
const createSceneMock = vi.fn();
const reorderScenesMock = vi.fn();
const updateSceneWithLockMock = vi.fn();
const restoreSceneVersionMock = vi.fn();

vi.mock("@/lib/auth/require-auth", () => ({
  AuthGuardError,
  requireAuth: (...args: unknown[]) => requireAuthMock(...args),
}));

vi.mock("@/lib/screenplay/scene.service", () => ({
  createScene: (...args: unknown[]) => createSceneMock(...args),
  reorderScenes: (...args: unknown[]) => reorderScenesMock(...args),
  updateSceneWithLock: (...args: unknown[]) => updateSceneWithLockMock(...args),
  requireSceneAccess: vi.fn(),
  deleteScene: vi.fn(),
}));

vi.mock("@/lib/screenplay/scene-version.service", () => ({
  restoreSceneVersion: (...args: unknown[]) => restoreSceneVersionMock(...args),
  createSceneVersion: vi.fn(),
  listSceneVersions: vi.fn(),
}));

import { POST as createSceneRoute } from "@/app/api/scripts/[scriptId]/scenes/route";
import { PATCH as reorderScenesRoute } from "@/app/api/scripts/[scriptId]/scenes/reorder/route";
import { PATCH as updateSceneRoute } from "@/app/api/scenes/[sceneId]/route";
import { POST as restoreVersionRoute } from "@/app/api/scenes/[sceneId]/versions/[versionId]/restore/route";

const sampleScene1: Scene = {
  id: SCENE_1_ID,
  scriptId: SCRIPT_ID,
  actId: ACT_ID,
  sequenceId: SEQ_ID,
  orderIndex: 0,
  sceneNumber: "1",
  heading: "INT. ROXY THEATER - NIGHT",
  customTitle: null,
  timeOfDay: null,
  synopsis: null,
  objective: null,
  conflict: null,
  emotionalTone: null,
  storyPurpose: null,
  importance: "supporting",
  estimatedDurationSec: null,
  status: "draft",
  sceneNotes: null,
  soundMusicNotes: null,
  attachmentsJson: [],
  screenplayBlocks: {
    type: "doc",
    content: [
      {
        type: "sceneHeading",
        content: [{ type: "text", text: "INT. ROXY THEATER - NIGHT" }],
      },
      {
        type: "action",
        content: [{ type: "text", text: "A 35mm projector hums in the dark." }],
      },
      {
        type: "character",
        content: [{ type: "text", text: "ARJUN" }],
      },
      {
        type: "dialogue",
        content: [{ type: "text", text: "One last reel." }],
      },
    ],
  },
  version: 1,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
};

describe("Phase 2 — Mandatory Screenplay Workflow Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAuthMock.mockResolvedValue({
      user: { id: USER_ID, email: "writer@example.com" },
    });
  });

  it("Test #2: creates a scene linked to the correct script, act, and sequence", async () => {
    createSceneMock.mockResolvedValueOnce(sampleScene1);

    const res = await createSceneRoute(
      new Request(`http://localhost:3000/api/scripts/${SCRIPT_ID}/scenes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actId: ACT_ID,
          sequenceId: SEQ_ID,
          heading: "INT. ROXY THEATER - NIGHT",
        }),
      }),
      { params: Promise.resolve({ scriptId: SCRIPT_ID }) },
    );

    expect(res.status).toBe(201);
    expect(createSceneMock).toHaveBeenCalledWith(SCRIPT_ID, USER_ID, {
      actId: ACT_ID,
      sequenceId: SEQ_ID,
      heading: "INT. ROXY THEATER - NIGHT",
    });
  });

  it("Test #3: reorders scenes and persists updated orderIndex", async () => {
    reorderScenesMock.mockResolvedValueOnce([
      { ...sampleScene1, id: SCENE_2_ID, orderIndex: 0 },
      { ...sampleScene1, id: SCENE_1_ID, orderIndex: 1 },
    ]);

    const res = await reorderScenesRoute(
      new Request(
        `http://localhost:3000/api/scripts/${SCRIPT_ID}/scenes/reorder`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderedScenes: [
              { id: SCENE_2_ID, orderIndex: 0 },
              { id: SCENE_1_ID, orderIndex: 1 },
            ],
          }),
        },
      ),
      { params: Promise.resolve({ scriptId: SCRIPT_ID }) },
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { scenes: Scene[] };
    expect(body.scenes[0]?.id).toBe(SCENE_2_ID);
    expect(body.scenes[0]?.orderIndex).toBe(0);
    expect(body.scenes[1]?.id).toBe(SCENE_1_ID);
    expect(body.scenes[1]?.orderIndex).toBe(1);
  });

  it("Test #4: autosave queue coalesces concurrent edits and API returns 409 on stale version", async () => {
    const sentVersions: number[] = [];
    let releaseFirst!: () => void;

    const queue = new PerSceneSaveQueue(async (payload) => {
      sentVersions.push(payload.expectedVersion);
      if (sentVersions.length === 1) {
        await new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
      }
      return {
        ok: true,
        version: payload.expectedVersion + 1,
        updatedAt: new Date().toISOString(),
      };
    });

    const p1 = queue.enqueue({
      sceneId: SCENE_1_ID,
      heading: "EDIT 1",
      screenplayBlocks: { type: "doc", content: [] },
      expectedVersion: 1,
    });
    // Rapid concurrent edits while first request is in flight
    void queue.enqueue({
      sceneId: SCENE_1_ID,
      heading: "EDIT 2",
      screenplayBlocks: { type: "doc", content: [] },
      expectedVersion: 1,
    });
    void queue.enqueue({
      sceneId: SCENE_1_ID,
      heading: "EDIT 3",
      screenplayBlocks: { type: "doc", content: [] },
      expectedVersion: 1,
    });

    releaseFirst();
    await p1;

    // Only 2 requests sent (1st + coalesced latest), with monotonically increasing version
    expect(sentVersions).toEqual([1, 2]);

    // API returns 409 Conflict when expectedVersion is stale
    updateSceneWithLockMock.mockResolvedValueOnce({
      ok: false,
      conflict: true,
      latest: { ...sampleScene1, version: 3 },
    });

    const conflictRes = await updateSceneRoute(
      new Request(`http://localhost:3000/api/scenes/${SCENE_1_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          heading: "STALE EDIT",
          screenplayBlocks: { type: "doc", content: [] },
          expectedVersion: 1,
        }),
      }),
      { params: Promise.resolve({ sceneId: SCENE_1_ID }) },
    );

    expect(conflictRes.status).toBe(409);
  });

  it("Test #5: offline editing saves and recovers unsaved draft cleanly", async () => {
    const draft = {
      sceneId: SCENE_1_ID,
      baseVersion: 2,
      heading: "INT. OFFLINE DRAFT - NIGHT",
      screenplayBlocks: {
        type: "doc",
        content: [
          {
            type: "action",
            content: [{ type: "text", text: "Written while offline." }],
          },
        ],
      },
      savedAt: "2026-01-01T00:00:00Z",
      synced: false,
    };

    await saveOfflineSceneDraft(draft);
    const recovered = await loadOfflineSceneDraft(SCENE_1_ID);

    expect(recovered).not.toBeNull();
    expect(recovered?.heading).toBe("INT. OFFLINE DRAFT - NIGHT");
    expect(recovered?.baseVersion).toBe(2);
    expect(recovered?.synced).toBe(false);

    await clearOfflineSceneDraft(SCENE_1_ID);
    expect(await loadOfflineSceneDraft(SCENE_1_ID)).toBeNull();
  });

  it("Test #9: PDF export produces US Letter 8.5x11 print-ready screenplay PDF", async () => {
    const scriptTree: ScriptTree = {
      id: SCRIPT_ID,
      projectId: PROJECT_ID,
      title: "The Last Projectionist",
      subtitle: "Draft 1",
      writtenBy: "Alex Rivera",
      contactInfo: "alex@studio.com",
      draftNumber: 1,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      acts: [
        {
          id: ACT_ID,
          scriptId: SCRIPT_ID,
          title: "Act I",
          orderIndex: 0,
          createdAt: new Date("2026-01-01T00:00:00Z"),
          sequences: [
            {
              id: SEQ_ID,
              actId: ACT_ID,
              title: "Sequence 1",
              orderIndex: 0,
              createdAt: new Date("2026-01-01T00:00:00Z"),
              scenes: [sampleScene1],
            },
          ],
        },
      ],
    };

    const bytes = await generateScreenplayPdf(scriptTree, {
      includeTitlePage: true,
      includeSceneNumbers: true,
    });

    const loaded = await PDFDocument.load(bytes);
    // Title page + at least 1 script page
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(2);
    const firstPage = loaded.getPage(0);
    expect(firstPage.getWidth()).toBe(SCREENPLAY_PAGE_WIDTH);
    expect(firstPage.getHeight()).toBe(SCREENPLAY_PAGE_HEIGHT);
  });

  it("Test #10: version recovery restores exact previous scene content", async () => {
    const restoredScene: Scene = {
      ...sampleScene1,
      heading: "INT. ORIGINAL HEADING - NIGHT",
      version: 4,
    };
    restoreSceneVersionMock.mockResolvedValueOnce(restoredScene);

    const res = await restoreVersionRoute(
      new Request(
        `http://localhost:3000/api/scenes/${SCENE_1_ID}/versions/${VERSION_1_ID}/restore`,
        { method: "POST" },
      ),
      {
        params: Promise.resolve({
          sceneId: SCENE_1_ID,
          versionId: VERSION_1_ID,
        }),
      },
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { scene: Scene };
    expect(body.scene.heading).toBe("INT. ORIGINAL HEADING - NIGHT");
    expect(body.scene.version).toBe(4);
  });
});
