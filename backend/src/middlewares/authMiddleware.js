import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const authUserSelect = {
  id: true,
  fullName: true,
  email: true,
  phoneNumber: true,
  role: true,
  status: true,
  isVerified: true,
  latitude: true,
  longitude: true,
  areaName: true,
  searchRadiusKm: true,
  createdAt: true,
  updatedAt: true,
};

export const extractTokenFromRequest = (req) => {
  if (req.cookies?.[env.COOKIE_NAME]) {
    return req.cookies[env.COOKIE_NAME];
  }

  const authorization = req.headers.authorization;
  if (!authorization) {
    return null;
  }

  const parts = authorization.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
    throw new AppError(
      "Authorization header must use Bearer token format",
      401,
    );
  }

  return parts[1];
};

export const verifyJwtAndLoadUser = async (token) => {
  let payload;

  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError("Authentication token has expired", 401);
    }
    throw new AppError("Authentication token is invalid", 401);
  }

  if (
    typeof payload !== "object" ||
    !payload.sub ||
    !payload.email ||
    !payload.role
  ) {
    throw new AppError("Authentication token payload is invalid", 401);
  }

  const account = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: authUserSelect,
  });

  if (!account) {
    throw new AppError("Authenticated account is unavailable", 401);
  }

  if (account.status === "SUSPENDED") {
    throw new AppError(
      "Your account has been suspended. Please contact an administrator.",
      403,
    );
  }

  return account;
};

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractTokenFromRequest(req);
  if (!token) {
    throw new AppError("Authentication token is required", 401);
  }

  req.user = await verifyJwtAndLoadUser(token);
  next();
});

export const optionalAuthenticate = asyncHandler(async (req, _res, next) => {
  try {
    const token = extractTokenFromRequest(req);
    if (token) {
      req.user = await verifyJwtAndLoadUser(token);
    }
  } catch {
    req.user = undefined;
  }

  next();
});

export const requireVerified = (req, _res, next) => {
  if (!req.user) {
    next(new AppError("Authentication is required", 401));
    return;
  }

  if (!req.user.isVerified) {
    next(
      new AppError(
        "Account verification (OTP) is required before accessing this feature",
        403,
      ),
    );
    return;
  }

  next();
};
