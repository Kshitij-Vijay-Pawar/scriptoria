import "server-only";
import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";

function resolveMasterKey(secretOverride?: string): Buffer {
  const raw =
    secretOverride ||
    process.env.BYOK_ENCRYPTION_KEY ||
    process.env.NEON_AUTH_COOKIE_SECRET;
  if (!raw || raw.length < 16) {
    throw new Error("Missing BYOK_ENCRYPTION_KEY for AES-256-GCM vault");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

export interface EncryptedSecret {
  encryptedKey: string;
  iv: string;
  authTag: string;
  keyLast4: string;
}

export function encryptApiKey(
  plaintext: string,
  secretOverride?: string,
): EncryptedSecret {
  const key = resolveMasterKey(secretOverride);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    encryptedKey: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    keyLast4: plaintext.slice(-4),
  };
}

export function decryptApiKey(
  payload: { encryptedKey: string; iv: string; authTag: string },
  secretOverride?: string,
): string {
  const key = resolveMasterKey(secretOverride);
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(payload.iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(payload.authTag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.encryptedKey, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
