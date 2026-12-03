import { AppError } from "./AppError.js";

const formatZodIssues = (issues, fallbackKey) => {
  const errors = {};
  for (const issue of issues) {
    const key = issue.path.join(".") || fallbackKey;
    errors[key] ??= issue.message;
  }
  return errors;
};

export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    next(
      new AppError(
        "Request validation failed",
        400,
        formatZodIssues(result.error.issues, "body"),
      ),
    );
    return;
  }

  req.validatedBody = result.data;
  next();
};

export const validateQuery = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    next(
      new AppError(
        "Query parameter validation failed",
        400,
        formatZodIssues(result.error.issues, "query"),
      ),
    );
    return;
  }

  req.validatedQuery = result.data;
  next();
};

export const validateParams = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.params);
  if (!result.success) {
    next(
      new AppError(
        "Path parameter validation failed",
        400,
        formatZodIssues(result.error.issues, "params"),
      ),
    );
    return;
  }

  req.validatedParams = result.data;
  next();
};
