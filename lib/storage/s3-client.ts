import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export function getS3Client(): S3Client {
  const endpoint = env.AWS_ENDPOINT_URL_S3 || env.AWS_ENDPOINT_URL;
  if (!endpoint) {
    throw new Error("Missing AWS_ENDPOINT_URL_S3 / AWS_ENDPOINT_URL");
  }
  return new S3Client({
    endpoint,
    region: env.AWS_REGION,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    },
  });
}

export function buildAssetStorageKey(
  projectId: string,
  entityType: string,
  assetId: string,
  mimeType: string,
): string {
  const ext = MIME_TO_EXT[mimeType] ?? "bin";
  return `projects/${projectId}/${entityType}/${assetId}.${ext}`;
}

export function validateImageUpload(mimeType: string, byteLength: number): void {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    throw new Error(
      "Unsupported file type. Allowed formats: PNG, JPEG, WebP.",
    );
  }
  if (byteLength <= 0 || byteLength > MAX_IMAGE_FILE_BYTES) {
    throw new Error("File size must be between 1 byte and 10 MB.");
  }
}

export async function uploadObjectToStorage(
  key: string,
  body: Uint8Array | Buffer,
  mimeType: string,
): Promise<void> {
  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET_NAME,
      Key: key,
      Body: body,
      ContentType: mimeType,
    }),
  );
}

export async function getSignedAssetUrl(
  key: string,
  expiresInSeconds = 900,
): Promise<string> {
  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: env.S3_BUCKET_NAME,
    Key: key,
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

export async function deleteObjectFromStorage(key: string): Promise<void> {
  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: env.S3_BUCKET_NAME,
      Key: key,
    }),
  );
}
