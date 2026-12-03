import { env } from "../config/env.js";
import { prisma } from "../config/db.js";
import { sendError } from "../utils/apiResponse.js";

const persistSystemError = async (req, statusCode, error) => {
  try {
    await prisma.systemErrorLog.create({
      data: {
        statusCode,
        method: req.method || "UNKNOWN",
        path: req.originalUrl || req.path || "/",
        message: error.message || "Internal server error",
        stackTrace: error.stack || null,
      },
    });
  } catch (loggingError) {
    console.error("Failed to persist SystemErrorLog:", loggingError);
  }
};

export const errorMiddleware = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  let statusCode = error.statusCode || 500;
  let message = error.message || "Internal server error";
  let errors = error.errors;

  if (error.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Request body contains invalid JSON";
  }

  if (error.name === "MulterError") {
    statusCode = 400;
    message = error.message || "File upload error";
  }

  if (error.code === "P2002") {
    statusCode = 409;
    message = "A record with the same unique value already exists";
  }

  if (error.code === "P2003") {
    statusCode = 400;
    message = "Referenced record does not exist or cannot be modified";
  }

  if (error.code === "P2023") {
    statusCode = 400;
    message = "Invalid identifier format";
  }

  if (error.code === "P2025") {
    statusCode = 404;
    message = "Requested record was not found";
  }

  if (statusCode >= 500) {
    console.error(error);
    void persistSystemError(req, statusCode, error);
    message = "Internal server error";
    errors =
      env.NODE_ENV === "development" ? { detail: error.message } : undefined;
  }

  return sendError(res, { statusCode, message, errors });
};
