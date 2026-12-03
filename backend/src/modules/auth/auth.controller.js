import { env } from "../../config/env.js";
import { authService } from "./auth.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";

const authCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
};

const sendAuthenticatedResponse = (
  res,
  { statusCode = 200, message, data, extraData = {} },
) => {
  res.cookie(env.COOKIE_NAME, data.token, authCookieOptions);

  return sendSuccess(res, {
    statusCode,
    message,
    data: {
      user: data.user,
      token: data.token,
      ...extraData,
    },
  });
};

export const register = async (req, res) => {
  const data = await authService.register(req.validatedBody);

  return sendAuthenticatedResponse(res, {
    statusCode: 201,
    message: "Registration successful. Please verify the 6-digit OTP sent to your email.",
    data,
    extraData: { otpExpiresAt: data.otpExpiresAt },
  });
};

export const login = async (req, res) => {
  const data = await authService.login(req.validatedBody);

  return sendAuthenticatedResponse(res, {
    message: "Login successful",
    data,
  });
};

export const verifyOtp = async (req, res) => {
  const data = await authService.verifyOtp({
    authenticatedUser: req.user,
    ...req.validatedBody,
  });

  return sendAuthenticatedResponse(res, {
    message: data.alreadyVerified
      ? "Account is already verified"
      : "Account verified successfully",
    data,
  });
};

export const resendOtp = async (req, res) => {
  const data = await authService.resendOtp({
    authenticatedUser: req.user,
    ...req.validatedBody,
  });

  return sendSuccess(res, {
    message: "A new 6-digit OTP has been sent to your email",
    data,
  });
};

export const logout = async (_req, res) => {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
  });

  return sendSuccess(res, {
    message: "Logout successful",
  });
};

export const getCurrentUser = async (req, res) =>
  sendSuccess(res, {
    message: "Current user retrieved",
    data: { user: authService.getProfile(req.user) },
  });
