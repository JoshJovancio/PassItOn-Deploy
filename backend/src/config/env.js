import "dotenv/config";
import { z } from "zod";

const optionalNonEmptyString = z.preprocess((val) => {
  if (typeof val === "string" && val.trim() === "") return undefined;
  return val;
}, z.string().trim().min(1).optional());

const optionalPort = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  return Number(val);
}, z.number().int().positive().max(65535).optional());

const optionalBoolean = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  if (typeof val === "boolean") return val;
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return val;
}, z.boolean().optional());

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(5001),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().min(1).default("7d"),
  COOKIE_NAME: z.string().min(1).default("passiton_token"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  FRONTEND_URL: z
    .url({
      protocol: /^https?$/,
      error: "FRONTEND_URL must be an absolute HTTP/HTTPS URL",
    })
    .default("http://localhost:3000"),
  APP_BASE_URL: z
    .url({
      protocol: /^https?$/,
      error: "APP_BASE_URL must be an absolute HTTP/HTTPS URL",
    })
    .default("http://localhost:5001"),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  OTP_EXPIRY_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  UPLOAD_DIR: z.string().min(1).default("uploads"),

  // External: Google Maps Platform
  GOOGLE_MAPS_API_KEY: optionalNonEmptyString,

  // External: SMTP / Email
  SMTP_HOST: optionalNonEmptyString,
  SMTP_PORT: optionalPort,
  SMTP_SECURE: optionalBoolean,
  SMTP_USER: optionalNonEmptyString,
  SMTP_PASS: optionalNonEmptyString,
  SMTP_FROM: optionalNonEmptyString,

  // External: Cloudflare R2 (S3-compatible Object Storage)
  R2_ACCOUNT_ID: optionalNonEmptyString,
  R2_ACCESS_KEY_ID: optionalNonEmptyString,
  R2_SECRET_ACCESS_KEY: optionalNonEmptyString,
  R2_BUCKET_NAME: optionalNonEmptyString,
  R2_ENDPOINT: optionalNonEmptyString,
  R2_PUBLIC_URL: optionalNonEmptyString,
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join(", ");

  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = Object.freeze(parsed.data);
