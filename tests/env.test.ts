import { describe, expect, it } from "vitest";
import { parseServerEnv } from "@/lib/env";

const validEnv: Record<string, string> = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://user:pass@localhost:5432/scriptoria",
  NEON_AUTH_BASE_URL: "https://auth.example.neon.tech",
  NEON_AUTH_COOKIE_SECRET: "a-very-secure-cookie-secret-1234",
  AWS_ACCESS_KEY_ID: "test-access-key",
  AWS_SECRET_ACCESS_KEY: "test-secret-key",
  AWS_REGION: "auto",
  AWS_ENDPOINT_URL_S3: "https://s3.example.neon.tech",
};

describe("parseServerEnv()", () => {
  it("parses a valid server environment with defaults", () => {
    const parsed = parseServerEnv(validEnv);
    expect(parsed.DATABASE_URL).toBe(validEnv.DATABASE_URL);
    expect(parsed.S3_BUCKET_NAME).toBe("uploads");
    expect(parsed.NODE_ENV).toBe("test");
  });

  it("throws a descriptive error when required variables are missing", () => {
    expect(() => parseServerEnv({ NODE_ENV: "test" })).toThrow(
      /Invalid server environment configuration/,
    );
  });

  it("rejects short NEON_AUTH_COOKIE_SECRET values", () => {
    expect(() =>
      parseServerEnv({
        ...validEnv,
        NEON_AUTH_COOKIE_SECRET: "too-short",
      }),
    ).toThrow(/NEON_AUTH_COOKIE_SECRET/);
  });
});
