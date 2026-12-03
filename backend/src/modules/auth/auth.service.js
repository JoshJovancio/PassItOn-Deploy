import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { authRepository } from "./auth.repository.js";
import { emailService } from "../../services/emailService.js";
import { comparePassword } from "../../utils/comparePassword.js";
import { generateToken } from "../../utils/generateToken.js";
import { hashPassword } from "../../utils/hashPassword.js";
import { AppError } from "../../utils/AppError.js";

const toSafeUser = (user) => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  phoneNumber: user.phoneNumber,
  role: user.role,
  status: user.status,
  isVerified: user.isVerified,
  latitude: user.latitude,
  longitude: user.longitude,
  areaName: user.areaName,
  searchRadiusKm: user.searchRadiusKm,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const generateOtpCode = () => String(crypto.randomInt(100000, 1000000));

const issueAndSendOtp = async (user) => {
  await authRepository.invalidateUnusedOtps(user.id);

  const code = generateOtpCode();
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000);

  await authRepository.createOtp({
    userId: user.id,
    code,
    expiresAt,
  });

  await emailService.sendOtpEmail({
    to: user.email,
    fullName: user.fullName,
    code,
    expiresInMinutes: env.OTP_EXPIRY_MINUTES,
  });

  return { expiresAt };
};

const resolveTargetUser = async (authenticatedUser, email) => {
  if (authenticatedUser) {
    return authRepository.findUserById(authenticatedUser.id);
  }

  if (!email) {
    throw new AppError("Email is required when not authenticated", 400, {
      email: "Email is required",
    });
  }

  return authRepository.findUserByEmail(email);
};

export const authService = {
  async register({ fullName, email, phoneNumber, password }) {
    const existingUser = await authRepository.findUserByEmail(email);

    if (existingUser) {
      throw new AppError("Email is already registered", 409, {
        email: "Use a different email address",
      });
    }

    const passwordHash = await hashPassword(password);

    const user = await authRepository.createMember({
      fullName,
      email,
      phoneNumber,
      passwordHash,
      role: "MEMBER",
      status: "ACTIVE",
      isVerified: false,
    });

    const { expiresAt } = await issueAndSendOtp(user);

    return {
      token: generateToken(user),
      user: toSafeUser(user),
      otpExpiresAt: expiresAt,
    };
  },

  async login({ email, password }) {
    const account = await authRepository.findUserByEmail(email);

    if (!account) {
      throw new AppError("Invalid email or password", 401);
    }

    if (account.status === "SUSPENDED") {
      throw new AppError(
        "Your account has been suspended. Please contact an administrator.",
        403,
      );
    }

    const passwordMatches = await comparePassword(
      password,
      account.passwordHash,
    );

    if (!passwordMatches) {
      throw new AppError("Invalid email or password", 401);
    }

    return {
      token: generateToken(account),
      user: toSafeUser(account),
    };
  },

  async verifyOtp({ authenticatedUser, email, code }) {
    const user = await resolveTargetUser(authenticatedUser, email);

    if (!user) {
      throw new AppError("Account not found", 404);
    }

    if (user.status === "SUSPENDED") {
      throw new AppError(
        "Your account has been suspended. Please contact an administrator.",
        403,
      );
    }

    if (user.isVerified) {
      return {
        alreadyVerified: true,
        token: generateToken(user),
        user: toSafeUser(user),
      };
    }

    const latestOtp = await authRepository.findLatestUnusedOtp(user.id);

    if (!latestOtp) {
      throw new AppError(
        "No active OTP found. Please request a new OTP.",
        400,
      );
    }

    if (latestOtp.expiresAt.getTime() < Date.now()) {
      throw new AppError("OTP has expired. Please request a new OTP.", 400);
    }

    if (latestOtp.attempts >= env.OTP_MAX_ATTEMPTS) {
      throw new AppError(
        "Maximum OTP verification attempts exceeded. Please request a new OTP.",
        400,
      );
    }

    if (latestOtp.code !== code) {
      const updated = await authRepository.incrementOtpAttempts(latestOtp.id);
      const remaining = Math.max(0, env.OTP_MAX_ATTEMPTS - updated.attempts);
      throw new AppError(
        remaining > 0
          ? `Invalid OTP code. ${remaining} attempt(s) remaining.`
          : "Invalid OTP code. Maximum attempts reached; please request a new OTP.",
        400,
        { code: "Invalid OTP code" },
      );
    }

    const verifiedUser = await authRepository.markOtpUsedAndVerifyUser(
      latestOtp.id,
      user.id,
    );

    return {
      alreadyVerified: false,
      token: generateToken(verifiedUser),
      user: toSafeUser(verifiedUser),
    };
  },

  async resendOtp({ authenticatedUser, email }) {
    const user = await resolveTargetUser(authenticatedUser, email);

    if (!user) {
      throw new AppError("Account not found", 404);
    }

    if (user.status === "SUSPENDED") {
      throw new AppError(
        "Your account has been suspended. Please contact an administrator.",
        403,
      );
    }

    if (user.isVerified) {
      throw new AppError("Account is already verified", 400);
    }

    const { expiresAt } = await issueAndSendOtp(user);

    return {
      email: user.email,
      otpExpiresAt: expiresAt,
    };
  },

  getProfile(user) {
    return toSafeUser(user);
  },
};
