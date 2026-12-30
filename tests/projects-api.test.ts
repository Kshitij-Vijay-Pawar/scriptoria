import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthGuardError } from "@/lib/auth/errors";
import type { Project } from "@/lib/db/schema";

const USER_A_ID = "11111111-1111-4111-8111-111111111111";
const USER_B_ID = "22222222-2222-4222-8222-222222222222";
const PROJECT_A_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const mockProjectA: Project = {
  id: PROJECT_A_ID,
  ownerId: USER_A_ID,
  title: "The Last Projectionist",
  logline: "An aging projectionist screens one last reel.",
  genre: "Drama",
  format: "feature",
  status: "active",
  coverImageUrl: null,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
};

const requireAuthMock = vi.fn();
const requireProjectAccessMock = vi.fn();
const listProjectsMock = vi.fn();
const createProjectMock = vi.fn();
const updateProjectMock = vi.fn();
const deleteProjectMock = vi.fn();

vi.mock("@/lib/auth/require-auth", () => ({
  AuthGuardError,
  requireAuth: (...args: unknown[]) => requireAuthMock(...args),
  requireProjectAccess: (...args: unknown[]) =>
    requireProjectAccessMock(...args),
  requireProjectRole: async (...args: unknown[]) => ({
    project: await requireProjectAccessMock(...args),
    role: "owner",
  }),
}));

vi.mock("@/lib/projects/project.service", () => ({
  listProjects: (...args: unknown[]) => listProjectsMock(...args),
  createProject: (...args: unknown[]) => createProjectMock(...args),
  updateProject: (...args: unknown[]) => updateProjectMock(...args),
  deleteProject: (...args: unknown[]) => deleteProjectMock(...args),
}));

import { GET as listProjectsHandler, POST as createProjectHandler } from "@/app/api/projects/route";
import {
  DELETE as deleteProjectHandler,
  GET as getProjectHandler,
  PATCH as patchProjectHandler,
} from "@/app/api/projects/[projectId]/route";

describe("Phase 1 — Projects API & Tenant Isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests with 401", async () => {
    requireAuthMock.mockRejectedValueOnce(new AuthGuardError("Unauthorized", 401));

    const res = await listProjectsHandler(
      new Request("http://localhost:3000/api/projects"),
    );

    expect(res.status).toBe(401);
  });

  it("creates a project scoped to the authenticated owner (Workflow Test #1)", async () => {
    requireAuthMock.mockResolvedValueOnce({
      user: { id: USER_A_ID, email: "writerA@example.com" },
    });
    createProjectMock.mockResolvedValueOnce(mockProjectA);

    const res = await createProjectHandler(
      new Request("http://localhost:3000/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "The Last Projectionist",
          logline: "An aging projectionist screens one last reel.",
          genre: "Drama",
          format: "feature",
        }),
      }),
    );

    expect(res.status).toBe(201);
    expect(createProjectMock).toHaveBeenCalledWith(USER_A_ID, {
      title: "The Last Projectionist",
      logline: "An aging projectionist screens one last reel.",
      genre: "Drama",
      format: "feature",
    });
  });

  it("returns 404 when User B attempts GET, PATCH, or DELETE on User A's project", async () => {
    requireAuthMock.mockResolvedValue({
      user: { id: USER_B_ID, email: "writerB@example.com" },
    });
    requireProjectAccessMock.mockRejectedValue(
      new AuthGuardError("Project not found", 404),
    );

    const params = Promise.resolve({ projectId: PROJECT_A_ID });

    const getRes = await getProjectHandler(
      new Request(`http://localhost:3000/api/projects/${PROJECT_A_ID}`),
      { params },
    );
    expect(getRes.status).toBe(404);

    const patchRes = await patchProjectHandler(
      new Request(`http://localhost:3000/api/projects/${PROJECT_A_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Hijacked" }),
      }),
      { params },
    );
    expect(patchRes.status).toBe(404);

    const deleteRes = await deleteProjectHandler(
      new Request(`http://localhost:3000/api/projects/${PROJECT_A_ID}`, {
        method: "DELETE",
      }),
      { params },
    );
    expect(deleteRes.status).toBe(404);

    expect(updateProjectMock).not.toHaveBeenCalled();
    expect(deleteProjectMock).not.toHaveBeenCalled();
  });
});
