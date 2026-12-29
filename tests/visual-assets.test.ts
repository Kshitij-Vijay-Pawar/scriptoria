import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthGuardError } from "@/lib/auth/errors";
import {
  buildAssetStorageKey,
  validateImageUpload,
} from "@/lib/storage/s3-client";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const PROJECT_ID = "33333333-3333-4333-8333-333333333333";
const ASSET_ID = "44444444-4444-4444-8444-444444444444";

const requireAuthMock = vi.fn();
const requireAssetAccessMock = vi.fn();
const getSignedAssetUrlMock = vi.fn();

vi.mock("@/lib/auth/require-auth", () => ({
  AuthGuardError,
  requireAuth: (...args: unknown[]) => requireAuthMock(...args),
  requireProjectAccess: vi.fn(),
}));

vi.mock("@/lib/visuals/asset.service", () => ({
  requireAssetAccess: (...args: unknown[]) => requireAssetAccessMock(...args),
  updateAsset: vi.fn(),
  deleteAsset: vi.fn(),
}));

vi.mock("@/lib/storage/s3-client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/storage/s3-client")>(
    "@/lib/storage/s3-client",
  );
  return {
    ...actual,
    getSignedAssetUrl: (...args: unknown[]) => getSignedAssetUrlMock(...args),
  };
});

import { GET as getAssetRoute } from "@/app/api/assets/[assetId]/route";

describe("Phase 4 — Visual Assets & Workflow Test #8", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("namespaces S3 keys by project, entityType, and assetId and validates MIME/size", () => {
    const key = buildAssetStorageKey(
      PROJECT_ID,
      "character",
      ASSET_ID,
      "image/png",
    );
    expect(key).toBe(`projects/${PROJECT_ID}/character/${ASSET_ID}.png`);

    expect(() => validateImageUpload("image/png", 1024)).not.toThrow();
    expect(() => validateImageUpload("application/pdf", 1024)).toThrow(
      /Unsupported file type/,
    );
    expect(() =>
      validateImageUpload("image/jpeg", 11 * 1024 * 1024),
    ).toThrow(/File size/);
  });

  it("Test #8: returns signed URL for owner and 404 for unauthorized user", async () => {
    requireAuthMock.mockResolvedValueOnce({
      user: { id: USER_A, email: "owner@example.com" },
    });
    requireAssetAccessMock.mockResolvedValueOnce({
      id: ASSET_ID,
      projectId: PROJECT_ID,
      entityType: "character",
      storageKey: `projects/${PROJECT_ID}/character/${ASSET_ID}.png`,
      generationStatus: "ready",
    });
    getSignedAssetUrlMock.mockResolvedValueOnce(
      "https://s3.neon.tech/uploads/signed-url",
    );

    const okRes = await getAssetRoute(
      new Request(`http://localhost:3000/api/assets/${ASSET_ID}`),
      { params: Promise.resolve({ assetId: ASSET_ID }) },
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as { asset: { signedUrl: string } };
    expect(body.asset.signedUrl).toBe(
      "https://s3.neon.tech/uploads/signed-url",
    );

    // User B cannot access User A's asset
    requireAuthMock.mockResolvedValueOnce({
      user: { id: USER_B, email: "other@example.com" },
    });
    requireAssetAccessMock.mockRejectedValueOnce(
      new AuthGuardError("Asset not found", 404),
    );

    const deniedRes = await getAssetRoute(
      new Request(`http://localhost:3000/api/assets/${ASSET_ID}`),
      { params: Promise.resolve({ assetId: ASSET_ID }) },
    );
    expect(deniedRes.status).toBe(404);
  });
});
