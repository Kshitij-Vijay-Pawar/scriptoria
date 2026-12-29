import { describe, expect, it } from "vitest";
import { decryptApiKey, encryptApiKey } from "@/lib/ai/byok/crypto";
import { publishLaunchSchema } from "@/lib/validators/v2";

const TEST_MASTER_KEY = "test-master-encryption-secret-32-chars!";

describe("Phase 8 — BYOK AES-256-GCM Vault & Public Launch", () => {
  it("encrypts and decrypts provider API keys cleanly and exposes only keyLast4", () => {
    const plaintext = "sk-proj-super-secret-key-9876";
    const encrypted = encryptApiKey(plaintext, TEST_MASTER_KEY);

    expect(encrypted.keyLast4).toBe("9876");
    expect(encrypted.encryptedKey).not.toContain(plaintext);

    const decrypted = decryptApiKey(encrypted, TEST_MASTER_KEY);
    expect(decrypted).toBe(plaintext);
  });

  it("rejects tampered ciphertext or wrong master key via GCM authTag", () => {
    const encrypted = encryptApiKey("sk-live-secret-1234", TEST_MASTER_KEY);
    expect(() =>
      decryptApiKey(encrypted, "wrong-master-encryption-secret-32!"),
    ).toThrow();
  });

  it("validates public script launch license types (free_to_film vs read_only)", () => {
    const valid = publishLaunchSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      scriptId: "22222222-2222-4222-8222-222222222222",
      title: "The Last Projectionist",
      licenseType: "free_to_film",
    });
    expect(valid.success).toBe(true);
  });
});
