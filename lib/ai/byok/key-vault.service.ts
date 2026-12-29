import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { userApiKeys, type UserApiKey } from "@/lib/db/schema";
import type { CreateApiKeyInput } from "@/lib/validators/v2";
import { decryptApiKey, encryptApiKey } from "./crypto";

export type SafeUserApiKey = Omit<
  UserApiKey,
  "encryptedKey" | "iv" | "authTag"
>;

function toSafeKey(row: UserApiKey): SafeUserApiKey {
  return {
    id: row.id,
    userId: row.userId,
    provider: row.provider,
    label: row.label,
    baseUrl: row.baseUrl,
    keyLast4: row.keyLast4,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listUserApiKeys(
  userId: string,
): Promise<SafeUserApiKey[]> {
  const rows = await db
    .select()
    .from(userApiKeys)
    .where(eq(userApiKeys.userId, userId))
    .orderBy(desc(userApiKeys.createdAt));

  return rows.map(toSafeKey);
}

export async function saveUserApiKey(
  userId: string,
  input: CreateApiKeyInput,
): Promise<SafeUserApiKey> {
  const encrypted = encryptApiKey(input.apiKey);

  const [created] = await db
    .insert(userApiKeys)
    .values({
      userId,
      provider: input.provider,
      label: input.label,
      baseUrl: input.baseUrl || null,
      encryptedKey: encrypted.encryptedKey,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
      keyLast4: encrypted.keyLast4,
      isActive: true,
    })
    .returning();

  if (!created) throw new Error("Failed to store encrypted API key");
  return toSafeKey(created);
}

export async function revokeUserApiKey(
  userId: string,
  keyId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(userApiKeys)
    .where(and(eq(userApiKeys.id, keyId), eq(userApiKeys.userId, userId)))
    .returning({ id: userApiKeys.id });

  return deleted.length > 0;
}

export async function getDecryptedActiveKey(
  userId: string,
  provider: UserApiKey["provider"],
): Promise<{ apiKey: string; baseUrl: string | null } | null> {
  const [row] = await db
    .select()
    .from(userApiKeys)
    .where(
      and(
        eq(userApiKeys.userId, userId),
        eq(userApiKeys.provider, provider),
        eq(userApiKeys.isActive, true),
      ),
    )
    .orderBy(desc(userApiKeys.updatedAt))
    .limit(1);

  if (!row) return null;
  return {
    apiKey: decryptApiKey({
      encryptedKey: row.encryptedKey,
      iv: row.iv,
      authTag: row.authTag,
    }),
    baseUrl: row.baseUrl,
  };
}
