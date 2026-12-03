import multer from "multer";
import { AppError } from "../utils/AppError.js";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per photo
    files: 5,
  },
  fileFilter(_req, file, callback) {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      callback(
        new AppError(
          "Only JPEG, PNG, and WebP images are allowed",
          400,
          { images: "Unsupported image format" },
        ),
      );
      return;
    }
    callback(null, true);
  },
});

/**
 * Accepts multipart/form-data (`images` field, up to 5 files) and safely passes
 * JSON requests through untouched (so API clients can also supply pre-uploaded imageUrls).
 */
export const uploadListingImages = (req, res, next) => {
  if (req.is("multipart/form-data")) {
    upload.array("images", 5)(req, res, next);
    return;
  }
  next();
};
