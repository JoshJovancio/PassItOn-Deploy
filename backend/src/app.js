import path from "node:path";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";
import { corsOptions } from "./config/cors.js";
import { env } from "./config/env.js";
import { createSwaggerSpecs } from "./config/swagger.js";

import authRoutes from "./modules/auth/auth.routes.js";
import usersRoutes from "./modules/users/users.routes.js";
import categoriesRoutes from "./modules/categories/categories.routes.js";
import listingsRoutes from "./modules/listings/listings.routes.js";
import transactionsRoutes from "./modules/transactions/transactions.routes.js";
import notificationsRoutes from "./modules/notifications/notifications.routes.js";
import moderationRoutes from "./modules/moderation/moderation.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";

import { errorMiddleware } from "./middlewares/errorMiddleware.js";
import { notFoundMiddleware } from "./middlewares/notFoundMiddleware.js";
import { sendSuccess } from "./utils/apiResponse.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));

// Local dev static serving for uploaded images until Cloudflare R2 is configured
app.use(
  "/uploads",
  express.static(path.resolve(process.cwd(), env.UPLOAD_DIR)),
);

/**
 * @swagger
 * tags:
 *   - name: Health
 *     description: Service health checks
 */

/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: API health check
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: PassItOn API is healthy
 */
app.get("/api/health", (_req, res) =>
  sendSuccess(res, {
    message: "PassItOn API is healthy",
    data: { status: "ok" },
  }),
);

if (env.NODE_ENV !== "production") {
  const swaggerSpecs = createSwaggerSpecs();
  app.get("/api-docs.json", (_req, res) => res.json(swaggerSpecs));
  app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpecs, {
      customSiteTitle: "PassItOn API Docs",
    }),
  );
}

// API v1 routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", usersRoutes);
app.use("/api/v1/categories", categoriesRoutes);
app.use("/api/v1/listings", listingsRoutes);
app.use("/api/v1/transactions", transactionsRoutes);
app.use("/api/v1/notifications", notificationsRoutes);
app.use("/api/v1/moderation", moderationRoutes);
app.use("/api/v1/admin", adminRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
