import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MemoryEntry } from "@/lib/db/schema";

const insertValuesMock = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    insert: () => ({
      values: (rows: unknown) => {
        insertValuesMock(rows);
        return {
          returning: async () => rows,
        };
      },
    }),
  },
}));

vi.mock("@/lib/ai/memory/embedding.service", () => ({
  generateEmbedding: async () => null,
}));

import { filterIsolatedApprovedMemories } from "@/lib/ai/memory/memory-retrieval.service";
import { recordSuggestedMemories } from "@/lib/ai/memory/memory-extraction.service";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const PROJECT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PROJECT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function makeMemory(overrides: Partial<MemoryEntry>): MemoryEntry {
  return {
    id: "m1",
    projectId: PROJECT_A,
    userId: USER_A,
    memoryType: "canonical",
    content: "Fact",
    status: "approved",
    sourceMessageId: null,
    sourceSceneId: null,
    confidence: 1,
    embedding: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("Phase 6 — Persistent AI Memory (Workflow Tests #6 & #7)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Test #6 & #7: strictly isolates memories by projectId + userId and excludes suggested/rejected rows", () => {
    const pool: MemoryEntry[] = [
      makeMemory({ id: "a-approved", projectId: PROJECT_A, userId: USER_A, status: "approved", content: "Project A canonical fact" }),
      makeMemory({ id: "a-suggested", projectId: PROJECT_A, userId: USER_A, status: "suggested", content: "Unapproved AI suggestion" }),
      makeMemory({ id: "a-rejected", projectId: PROJECT_A, userId: USER_A, status: "rejected", content: "Rejected fact" }),
      makeMemory({ id: "b-same-user", projectId: PROJECT_B, userId: USER_A, status: "approved", content: "Project B secret fact" }),
      makeMemory({ id: "a-other-user", projectId: PROJECT_A, userId: USER_B, status: "approved", content: "Other user fact" }),
    ];

    const retrieved = filterIsolatedApprovedMemories(pool, PROJECT_A, USER_A);
    expect(retrieved.map((m) => m.id)).toEqual(["a-approved"]);
  });

  it("Approval Gate Test: memory-extraction always writes status = 'suggested'", async () => {
    await recordSuggestedMemories(PROJECT_A, USER_A, [
      {
        memoryType: "character",
        content: "Arjun has a silver pocket watch.",
        confidence: 0.85,
      },
    ]);

    expect(insertValuesMock).toHaveBeenCalledTimes(1);
    const insertedRows = insertValuesMock.mock.calls[0]?.[0] as Array<{
      status: string;
      projectId: string;
      userId: string;
    }>;
    expect(insertedRows[0]?.status).toBe("suggested");
    expect(insertedRows[0]?.projectId).toBe(PROJECT_A);
    expect(insertedRows[0]?.userId).toBe(USER_A);
  });
});
