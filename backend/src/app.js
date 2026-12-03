import path from "node:path";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { corsOptions } from "./config/cors.js";
import { env } from "./config/env.js";
import { errorMiddleware } from "./middlewares/errorMiddleware.js";
import { notFoundMiddleware } from "./middlewares/notFoundMiddleware.js";
import { sendSuccess } from "./utils/apiResponse.js";

const app = express();

app.disable("x-powered-by");
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));

// Local dev static serving for uploaded images until Cloudflare R2 is configured
app.use("/uploads", express.static(path.resolve(process.cwd(), env.UPLOAD_DIR)));

app.get("/api/health", (_req, res) =>
  sendSuccess(res, {
    message: "PassItOn API is healthy",
    data: { status: "ok" },
  }),
);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
