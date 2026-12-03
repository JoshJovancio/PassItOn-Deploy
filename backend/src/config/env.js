import "dotenv/config";
import { z } from "zod";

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
  GOOGLE_MAPS_API_KEY: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  ADMIN_SEED_EMAIL: z.string().email().default("admin@passiton.local"),
  ADMIN_SEED_PASSWORD: z.string().min(8).default("Admin1234"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join(", ");

  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = Object.freeze(parsed.data);
