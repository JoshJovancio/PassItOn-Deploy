import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";

const MIME_TO_EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const getLocalListingDir = () =>
  path.resolve(process.cwd(), env.UPLOAD_DIR, "listings");

/**
 * Swappable object storage service.
 * Currently writes files to local disk under UPLOAD_DIR/listings.
 * Replace uploadFile/deleteFile internals with Cloudflare R2 (S3 PutObject/DeleteObject)
 * when R2 credentials are ready without changing any callers.
 */
export const storageService = {
  async uploadFile(file) {
    const ext =
      MIME_TO_EXT[file.mimetype] ||
      path.extname(file.originalname || "").toLowerCase() ||
      ".bin";
    const filename = `${crypto.randomUUID()}${ext}`;
    const targetDir = getLocalListingDir();

    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, filename), file.buffer);

    return `/uploads/listings/${filename}`;
  },

  async uploadFiles(files = []) {
    return Promise.all(files.map((file) => this.uploadFile(file)));
  },

  async deleteFile(imageUrl) {
    if (!imageUrl || !imageUrl.startsWith("/uploads/listings/")) {
      return;
    }

    const filename = path.basename(imageUrl);
    const fullPath = path.join(getLocalListingDir(), filename);
    await fs.unlink(fullPath).catch(() => undefined);
  },
};
