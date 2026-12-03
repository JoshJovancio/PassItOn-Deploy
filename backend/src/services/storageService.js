import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "../config/env.js";

const MIME_TO_EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const getLocalListingDir = () =>
  path.resolve(process.cwd(), env.UPLOAD_DIR, "listings");

export const isR2Configured = () =>
  Boolean(
    env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET_NAME &&
      (env.R2_ENDPOINT || env.R2_ACCOUNT_ID),
  );

const shouldUseR2 = () => env.NODE_ENV !== "test" && isR2Configured();

let cachedR2Client = null;

const getR2Endpoint = () =>
  (
    env.R2_ENDPOINT || `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
  ).replace(/\/+$/, "");

const getR2Client = () => {
  if (!cachedR2Client) {
    cachedR2Client = new S3Client({
      region: "auto",
      endpoint: getR2Endpoint(),
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    });
  }
  return cachedR2Client;
};

const buildR2PublicUrl = (objectKey) => {
  if (env.R2_PUBLIC_URL) {
    return `${env.R2_PUBLIC_URL.replace(/\/+$/, "")}/${objectKey}`;
  }
  return `${getR2Endpoint()}/${env.R2_BUCKET_NAME}/${objectKey}`;
};

const extractR2ObjectKey = (imageUrl) => {
  if (!imageUrl || imageUrl.startsWith("/uploads/")) return null;

  if (env.R2_PUBLIC_URL) {
    const prefix = `${env.R2_PUBLIC_URL.replace(/\/+$/, "")}/`;
    if (imageUrl.startsWith(prefix)) {
      return imageUrl.slice(prefix.length);
    }
  }

  const endpointPrefix = `${getR2Endpoint()}/${env.R2_BUCKET_NAME}/`;
  if (imageUrl.startsWith(endpointPrefix)) {
    return imageUrl.slice(endpointPrefix.length);
  }

  return null;
};

/**
 * Object storage service supporting Cloudflare R2 (S3-compatible) in dev/prod
 * with automatic local disk fallback in tests or when R2 credentials are absent.
 */
export const storageService = {
  getDriver() {
    return shouldUseR2() ? "r2" : "local";
  },

  async uploadFile(file) {
    const ext =
      MIME_TO_EXT[file.mimetype] ||
      path.extname(file.originalname || "").toLowerCase() ||
      ".bin";
    const filename = `${crypto.randomUUID()}${ext}`;

    if (shouldUseR2()) {
      const objectKey = `listings/${filename}`;
      await getR2Client().send(
        new PutObjectCommand({
          Bucket: env.R2_BUCKET_NAME,
          Key: objectKey,
          Body: file.buffer,
          ContentType: file.mimetype || "application/octet-stream",
        }),
      );
      return buildR2PublicUrl(objectKey);
    }

    const targetDir = getLocalListingDir();
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, filename), file.buffer);

    return `/uploads/listings/${filename}`;
  },

  async uploadFiles(files = []) {
    return Promise.all(files.map((file) => this.uploadFile(file)));
  },

  async deleteFile(imageUrl) {
    if (!imageUrl) return;

    if (imageUrl.startsWith("/uploads/listings/")) {
      const filename = path.basename(imageUrl);
      const fullPath = path.join(getLocalListingDir(), filename);
      await fs.unlink(fullPath).catch(() => undefined);
      return;
    }

    if (shouldUseR2()) {
      const objectKey = extractR2ObjectKey(imageUrl);
      if (objectKey) {
        await getR2Client()
          .send(
            new DeleteObjectCommand({
              Bucket: env.R2_BUCKET_NAME,
              Key: objectKey,
            }),
          )
          .catch(() => undefined);
      }
    }
  },
};
