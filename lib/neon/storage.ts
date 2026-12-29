import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export const UPLOADS_BUCKET = "uploads";

export function getStorageClient() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION || "auto";
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error("Missing Neon Object Storage (S3) environment variables");
  }

  return new S3Client({
    endpoint,
    region,
    forcePathStyle: true,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

export async function testObjectStorageRoundTrip(): Promise<{
  bucket: string;
  key: string;
  matched: boolean;
}> {
  const client = getStorageClient();
  const key = `_healthcheck/neon-${Date.now()}.txt`;
  const payload = "scriptoria-neon-storage-ok";

  await client.send(
    new PutObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: key,
      Body: payload,
      ContentType: "text/plain",
    }),
  );

  const got = await client.send(
    new GetObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: key,
    }),
  );
  const body = (await got.Body?.transformToString()) ?? "";

  await client.send(
    new DeleteObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: key,
    }),
  );

  return {
    bucket: UPLOADS_BUCKET,
    key,
    matched: body === payload,
  };
}
