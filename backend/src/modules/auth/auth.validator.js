import { z } from "zod";
import { validateBody } from "../../utils/validate.js";

const emailField = z
  .string({ error: "Email is required" })
  .trim()
  .email("Email must be valid")
  .max(254)
  .transform((value) => value.toLowerCase());

const phoneField = z
  .string({ error: "Phone number is required" })
  .trim()
  .min(8, "Phone number must be at least 8 characters")
  .max(20, "Phone number must be at most 20 characters")
  .regex(/^[+\d][\d\s\-()]{7,19}$/, "Phone number format is invalid");

const registerPasswordField = z
  .string({ error: "Password is required" })
  .min(8, "Password must contain at least 8 characters")
  .max(72, "Password must contain at most 72 characters")
  .regex(/\d/, "Password must contain at least one number");

const loginPasswordField = z
  .string({ error: "Password is required" })
  .min(1, "Password is required")
  .max(72, "Password must contain at most 72 characters");

const registerSchema = z
  .object({
    fullName: z
      .string({ error: "Full name is required" })
      .trim()
      .min(2, "Full name must contain at least 2 characters")
      .max(100, "Full name must contain at most 100 characters"),
    email: emailField,
    phoneNumber: phoneField,
    password: registerPasswordField,
  })
  .strict();

const loginSchema = z
  .object({
    email: emailField,
    password: loginPasswordField,
  })
  .strict();

const verifyOtpSchema = z
  .object({
    email: emailField.optional(),
    code: z
      .string({ error: "OTP code is required" })
      .trim()
      .regex(/^\d{6}$/, "OTP code must be a 6-digit number"),
  })
  .strict();

const resendOtpSchema = z
  .object({
    email: emailField.optional(),
  })
  .strict();

export const validateRegister = validateBody(registerSchema);
export const validateLogin = validateBody(loginSchema);
export const validateVerifyOtp = validateBody(verifyOtpSchema);
export const validateResendOtp = validateBody(resendOtpSchema);
